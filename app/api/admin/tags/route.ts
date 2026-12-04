import { NextResponse } from "next/server";
import { currentUser, isAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateTagsSchema } from "@/lib/validation";
import { canGenerateTags, env, trustedAppOrigins } from "@/lib/env";
import { sameOriginRejection } from "@/lib/production-env";
import { classifyRpcFailure, redactHashes } from "@/lib/rpc-outcome";
import { generateActivationCode, generateToken, hashActivationCode } from "@/lib/tokens";
import { toCsv } from "@/lib/csv";

type BatchRpcResult = {
  ok: boolean;
  error?: string;
  batch_id?: string;
  tags?: Array<{ id: string; token: string }>;
};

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

export async function POST(request: Request) {
  const rejected = sameOriginRejection(request.headers.get("origin"), trustedAppOrigins);
  if (rejected) {
    return NextResponse.json(rejected.body, { status: rejected.status });
  }

  const user = await currentUser();
  if (!user || !(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Not authorised." }, { status: 403 });
  }

  // Hashes are keyed per environment, so a batch minted here must be verifiable here.
  if (!canGenerateTags()) {
    return NextResponse.json(
      {
        error:
          "This environment is not the production deployment but uses the production Supabase project. Activation codes would be hashed with a different ACTIVATION_PEPPER than production verifies, so batch generation is disabled. Generate the batch from the production deployment.",
      },
      { status: 409 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = generateTagsSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Check the batch name and tag count." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  const expiresAt = new Date();
  expiresAt.setFullYear(expiresAt.getFullYear() + 2);
  const expiresIso = expiresAt.toISOString();

  // Codes exist only in this process's memory and in the returned CSV. The RPC receives
  // hashes only, and creates the batch and every tag in one transaction: the batch either
  // exists completely or not at all, so a failed request cannot orphan unclaimable tags.
  let result: BatchRpcResult | null = null;
  let codesByToken = new Map<string, string>();
  let confirmedRejection = false;
  let unknownOutcome = false;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const entries = Array.from({ length: parsed.data.count }, () => {
      const code = generateActivationCode();
      const token = generateToken();
      return { token, code, codeHash: hashActivationCode(code, env.activationPepper) };
    });
    codesByToken = new Map(entries.map((entry) => [entry.token, entry.code]));

    let data: unknown;
    let error: { code?: string | null; message?: string | null } | null = null;
    let status: number | null = null;

    try {
      const response = await admin.rpc("create_production_batch", {
        p_batch_name: parsed.data.batchName,
        p_created_by: user.id,
        p_tags: entries.map((entry) => ({
          token: entry.token,
          code_hash: entry.codeHash,
          expires_at: expiresIso,
        })),
      });
      data = response.data;
      error = response.error;
      status = response.status;
    } catch {
      // The request may have reached PostgreSQL. Never retry or claim a rollback.
      unknownOutcome = true;
      break;
    }

    if (error) {
      const kind = classifyRpcFailure(error, status);
      console.error("batch creation RPC failed", {
        kind,
        code: error.code ?? "",
        status,
        message: redactHashes(error.message),
      });

      // 23505 = a generated token or hash collided with an existing row. That response is
      // a confirmed rollback, so retrying with a fresh set is safe. A confirmed rejection
      // is not retried; an unknown outcome never is.
      if (kind === "rejected" && error.code === "23505" && attempt < 2) continue;
      if (kind === "rejected") confirmedRejection = true;
      else unknownOutcome = true;
      break;
    }

    if (!data || typeof data !== "object" || typeof (data as BatchRpcResult).ok !== "boolean") {
      // A 2xx without a usable RPC payload cannot prove the batch was not created.
      unknownOutcome = true;
      break;
    }

    result = data as BatchRpcResult;
    break;
  }

  const unknownBatchResponse = () =>
    NextResponse.json(
      {
        error: `The database response never arrived, so the batch "${parsed.data.batchName}" may or may not have been created. Before retrying, check the tag table and the admin overview's recent batches for a batch with this name and ${parsed.data.count} tags. If it exists, do not create it again: its activation codes were never shown, so re-issue that batch to generate a new set. If no such batch exists, creating it again is safe.`,
        code: "outcome_unknown",
        batchName: parsed.data.batchName,
        count: parsed.data.count,
      },
      { status: 503 },
    );

  if (confirmedRejection) {
    return NextResponse.json(
      {
        error:
          "The database refused the batch, so it was not created and nothing was stored. Check the server log and try again.",
        code: "batch_rejected",
      },
      { status: 500 },
    );
  }

  if (unknownOutcome || !result) {
    return unknownBatchResponse();
  }

  if (!result.ok) {
    return NextResponse.json(
      {
        error:
          result.error === "no_profile"
            ? "Your profile row is missing, so the batch could not be attributed and was not created. Finish your account setup and try again."
            : "The batch was refused, so it was not created. Check the batch name and count, then try again.",
        code: result.error === "no_profile" ? "no_profile" : "invalid_batch_request",
      },
      { status: result.error === "no_profile" ? 409 : 400 },
    );
  }

  if (!result.tags || !result.batch_id) {
    console.error("batch creation committed but the response was incomplete");
    return NextResponse.json(
      {
        error: `The database reported that the batch was created, but its response was incomplete, so its activation codes were never shown. Check the tag table for a batch named "${parsed.data.batchName}" with ${parsed.data.count} tags. If it exists, do not create it again: re-issue it to generate a new set of codes.`,
        code: "response_incomplete",
        batchName: parsed.data.batchName,
        count: parsed.data.count,
      },
      { status: 500 },
    );
  }

  if (result.tags.length !== parsed.data.count) {
    console.error("batch creation returned an unexpected tag count");
    return NextResponse.json(
      {
        error:
          "The batch was created but its activation codes could not be assembled, so the codes were not shown. Re-issue this batch from the tag table to generate a new set.",
        code: "response_incomplete",
      },
      { status: 500 },
    );
  }

  const batchId = result.batch_id;
  const rows = result.tags.map((tag) => {
    const code = codesByToken.get(tag.token);
    if (!code) return null;
    return [
      batchId,
      parsed.data.batchName,
      tag.id,
      tag.token,
      `${env.siteUrl}/b/${tag.token}`,
      code,
      expiresIso,
      "",
    ];
  });

  if (rows.some((row) => row === null)) {
    console.error("batch creation returned an unexpected tag set");
    return NextResponse.json(
      {
        error:
          "The batch was created but its activation codes could not be assembled, so the codes were not shown. Re-issue this batch from the tag table to generate a new set.",
        code: "response_incomplete",
      },
      { status: 500 },
    );
  }

  const csv = toCsv([CSV_HEADER, ...(rows as string[][])]);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bagid-${parsed.data.batchName.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
