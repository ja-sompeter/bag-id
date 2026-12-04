import { NextResponse } from "next/server";
import { currentUser, isAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { canGenerateTags, env, trustedAppOrigins } from "@/lib/env";
import { sameOriginRejection } from "@/lib/production-env";
import { classifyRpcFailure, redactHashes } from "@/lib/rpc-outcome";
import { generateActivationCode, hashActivationCode } from "@/lib/tokens";
import { toCsv } from "@/lib/csv";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNCLAIMED = ["unassigned", "pending_activation"];

const CSV_HEADER = [
  "batch_id",
  "batch",
  "tag_id",
  "token",
  "public_url",
  "activation_code",
  "activation_expires_at",
  "nfc_uid",
];

type ReissueRpcResult = {
  ok: boolean;
  error?: string;
  count?: number;
  generation?: number;
  tags?: Array<{ id: string; token: string; expires_at: string | null }>;
};

/** Machine-readable refusal shared by the fast path and the authoritative RPC check. */
function staleGenerationResponse(generation: number | null) {
  return NextResponse.json(
    {
      error:
        "Another re-issue for this batch finished first, so this request changed nothing and its codes were discarded. Reload the tag table to see the current generation, then run it again only if you still need new codes.",
      code: "stale_generation",
      generation,
    },
    { status: 409 },
  );
}

/**
 * Recovery for a batch whose CSV was lost or never arrived.
 *
 * New codes are generated in this process only. The database receives hashes and applies
 * them to the whole batch in one transaction (reissue_batch_codes), so a re-issue is
 * all-or-nothing and cannot race with activation or with another re-issue. The plaintext
 * codes live only in memory and in the single no-store CSV response.
 *
 * If that response never reaches the browser, the codes are gone: run re-issue again to
 * generate a completely new set. Nothing plaintext is ever stored, so there is no way to
 * recover a specific previous set.
 */
export async function POST(request: Request) {
  const rejected = sameOriginRejection(request.headers.get("origin"), trustedAppOrigins);
  if (rejected) {
    return NextResponse.json(rejected.body, { status: rejected.status });
  }

  const user = await currentUser();
  if (!user || !(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Not authorised." }, { status: 403 });
  }

  if (!canGenerateTags()) {
    return NextResponse.json(
      {
        error:
          "This environment is not the production deployment but uses the production Supabase project. Codes re-issued here would not verify in production. Use the production deployment.",
      },
      { status: 409 },
    );
  }

  const form = await request.formData().catch(() => null);
  const batchId = typeof form?.get("batchId") === "string" ? String(form.get("batchId")).trim() : "";
  if (!UUID.test(batchId)) {
    return NextResponse.json(
      { error: "Enter the batch id (a UUID) shown in the tag table." },
      { status: 400 },
    );
  }

  const generationValue = form?.get("expectedGeneration");
  const expectedGeneration =
    typeof generationValue === "string" && /^\d{1,9}$/.test(generationValue.trim())
      ? Number(generationValue)
      : NaN;
  if (!Number.isSafeInteger(expectedGeneration)) {
    return NextResponse.json(
      {
        error: "Reload the tag table and try again: this form did not include the batch generation.",
        code: "invalid_generation",
      },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  const { data: batch, error: batchError } = await admin
    .from("production_batches")
    .select("id, batch_name, code_generation")
    .eq("id", batchId)
    .maybeSingle();

  if (batchError) {
    console.error("batch lookup failed", {
      code: batchError.code,
      message: redactHashes(batchError.message),
    });
    return NextResponse.json(
      {
        error:
          "The batch could not be read, so no code was changed. Check that the database migration has been applied, then try again.",
        code: "batch_lookup_failed",
      },
      { status: 503 },
    );
  }

  if (!batch) {
    return NextResponse.json({ error: "That batch does not exist." }, { status: 404 });
  }

  // Fast refusal for an obviously stale form. The RPC repeats this comparison under the
  // batch row lock, which is what makes it safe against a concurrent re-issue.
  if (batch.code_generation !== expectedGeneration) {
    return staleGenerationResponse(batch.code_generation);
  }

  // Advisory read: prepare one code per currently eligible tag. The RPC re-reads this set
  // under a row lock and refuses the whole request if it no longer matches.
  const { data: tags, error } = await admin
    .from("tags")
    .select("id, token, activation_expires_at")
    .eq("batch_id", batchId)
    .in("status", UNCLAIMED)
    .is("owner_id", null)
    .order("created_at", { ascending: true })
    .limit(500);

  if (error) {
    console.error("code re-issue lookup failed", {
      code: error.code,
      message: redactHashes(error.message),
    });
    return NextResponse.json(
      { error: "The batch could not be read. No code was changed; try again." },
      { status: 500 },
    );
  }

  if (!tags || tags.length === 0) {
    return NextResponse.json(
      { error: "Every tag in this batch is already claimed, so there are no codes to re-issue." },
      { status: 400 },
    );
  }

  const codesById = new Map<string, string>();
  const payload = tags.map((tag) => {
    const code = generateActivationCode();
    codesById.set(tag.id, code);
    return { tag_id: tag.id, code_hash: hashActivationCode(code, env.activationPepper) };
  });

  let result: ReissueRpcResult | null = null;
  let confirmedRejection = false;
  let unknownOutcome = false;

  try {
    const response = await admin.rpc("reissue_batch_codes", {
      p_batch_id: batchId,
      p_expected_generation: expectedGeneration,
      p_tags: payload,
    });

    if (response.error) {
      const kind = classifyRpcFailure(response.error, response.status);
      console.error("code re-issue RPC failed", {
        kind,
        code: response.error.code ?? "",
        status: response.status,
        message: redactHashes(response.error.message),
      });
      if (kind === "rejected") confirmedRejection = true;
      else unknownOutcome = true;
    } else if (
      !response.data ||
      typeof response.data !== "object" ||
      typeof (response.data as ReissueRpcResult).ok !== "boolean"
    ) {
      unknownOutcome = true;
    } else {
      result = response.data as ReissueRpcResult;
    }
  } catch {
    unknownOutcome = true;
  }

  if (confirmedRejection) {
    return NextResponse.json(
      {
        error:
          "The database refused the re-issue, so no activation code changed. Check the server log; if this is a new deployment, confirm the database migration has been applied.",
        code: "reissue_rejected",
      },
      { status: 500 },
    );
  }

  if (unknownOutcome || !result) {
    return NextResponse.json(
      {
        error: `The database response never arrived, so this re-issue may or may not have completed. Reload the tag table and check the generation beside the batch id. If it is still ${expectedGeneration}, nothing was re-issued and you can run it again. If it is higher, the new codes were stored but the CSV was lost: reload and run re-issue again with the new generation to generate a fresh set. Never retry with the old generation, and assume the CSV is lost unless the download completed.`,
        code: "outcome_unknown",
        batchId,
        expectedGeneration,
      },
      { status: 503 },
    );
  }

  if (!result.ok) {
    const reason = result?.error;
    if (reason === "missing_batch") {
      return NextResponse.json({ error: "That batch does not exist." }, { status: 404 });
    }
    if (reason === "no_eligible" || reason === "invalid_tags") {
      return NextResponse.json(
        { error: "Every tag in this batch is already claimed, so there are no codes to re-issue." },
        { status: 400 },
      );
    }
    if (reason === "stale_generation") {
      return staleGenerationResponse(result.generation ?? null);
    }
    if (reason === "invalid_generation") {
      return NextResponse.json(
        {
          error: "Reload the tag table and try again: the batch generation is missing or invalid.",
          code: "invalid_generation",
        },
        { status: 400 },
      );
    }
    if (reason === "expired") {
      return NextResponse.json(
        {
          error:
            "This batch contains tags whose activation codes have expired (codes are valid for two years). Expiry is never extended automatically and a re-issue cannot revive them: generate a new batch for the replacement tags, or attach the existing tags to a customer with the manual assign tool.",
        },
        { status: 409 },
      );
    }
    if (reason === "changed") {
      return NextResponse.json(
        {
          error:
            "A tag in this batch was claimed or modified while the codes were being prepared, so nothing was re-issued and no code changed. Try again.",
        },
        { status: 409 },
      );
    }
    return NextResponse.json(
      {
        error: "The re-issue was refused, so no activation code changed.",
        code: reason ?? "reissue_rejected",
      },
      { status: 500 },
    );
  }

  const reissued = result.tags ?? [];
  const rows = reissued.map((tag) => {
    const code = codesById.get(tag.id);
    if (!code) return null;
    return [
      batchId,
      batch.batch_name,
      tag.id,
      tag.token,
      `${env.siteUrl}/b/${tag.token}`,
      code,
      tag.expires_at ?? "",
      "",
    ];
  });

  if (reissued.length !== (result.count ?? 0) || rows.some((row) => row === null)) {
    console.error("re-issue committed but the CSV could not be assembled");
    return NextResponse.json(
      {
        error:
          "The codes were replaced but could not be assembled into a CSV, so they were never shown. Run re-issue again to generate a completely new set; the previous set cannot be recovered.",
        code: "response_incomplete",
      },
      { status: 500 },
    );
  }

  const csv = toCsv([CSV_HEADER, ...(rows as string[][])]);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bagid-${batch.batch_name.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}-reissued.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
