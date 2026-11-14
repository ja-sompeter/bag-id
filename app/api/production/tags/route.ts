import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";

/**
 * Production API for a local NFC writer (Python, USB). The browser never
 * touches hardware. Authenticate with the x-api-key header matching
 * PRODUCTION_API_KEY; return 503 when the key is not configured.
 */
function authorised(request: Request): boolean {
  if (!env.productionKey || env.productionKey.length < 16) return false;
  const provided = Buffer.from(request.headers.get("x-api-key") ?? "");
  const expected = Buffer.from(env.productionKey);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

export async function GET(request: Request) {
  if (!authorised(request)) {
    return NextResponse.json({ error: "Unauthorized or production API not configured." }, { status: 401 });
  }

  const batch = new URL(request.url).searchParams.get("batch");
  const admin = createAdminClient();

  let query = admin
    .from("tags")
    .select("id, token, nfc_uid, status, batch_id, created_at")
    .order("created_at", { ascending: true })
    .limit(200);

  if (batch) query = query.eq("batch_id", batch);
  else query = query.eq("status", "unassigned");

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Could not list tags." }, { status: 500 });
  }

  return NextResponse.json({
    tags: (data ?? []).map((tag) => ({
      ...tag,
      url: `${env.siteUrl}/b/${tag.token}`,
    })),
    count: data?.length ?? 0,
  });
}

const LOG_STATUSES = new Set(["pending", "written", "verified", "failed", "locked"]);

export async function POST(request: Request) {
  if (!authorised(request)) {
    return NextResponse.json({ error: "Unauthorized or production API not configured." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const body = payload as { token?: string; nfc_uid?: string; status?: string; error_message?: string };
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const status = typeof body.status === "string" ? body.status : "";
  const nfcUid = typeof body.nfc_uid === "string" ? body.nfc_uid.trim().slice(0, 64) : null;

  if (!/^[A-Za-z0-9]{8,64}$/.test(token) || !LOG_STATUSES.has(status)) {
    return NextResponse.json({ error: "token and a valid status are required." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: tag } = await admin.from("tags").select("id, nfc_uid").eq("token", token).maybeSingle();
  if (!tag) return NextResponse.json({ error: "Unknown tag token." }, { status: 404 });

  if (nfcUid) {
    const { error: uidError } = await admin.from("tags").update({ nfc_uid: nfcUid }).eq("id", tag.id);
    if (uidError) {
      return NextResponse.json({ error: "That NFC UID is already recorded on another tag." }, { status: 409 });
    }
  }

  const now = new Date().toISOString();
  const { error } = await admin.from("production_logs").insert({
    tag_id: tag.id,
    nfc_uid: nfcUid,
    status,
    error_message: typeof body.error_message === "string" ? body.error_message.slice(0, 500) : null,
    written_at: status === "written" || status === "verified" || status === "locked" ? now : null,
    verified_at: status === "verified" || status === "locked" ? now : null,
    locked_at: status === "locked" ? now : null,
  });

  if (error) {
    return NextResponse.json({ error: "Could not record the production log." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, token, status });
}
