import { NextResponse } from "next/server";
import { currentUser, isAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateTagsSchema } from "@/lib/validation";
import { env } from "@/lib/env";
import { generateActivationCode, generateToken, hashActivationCode } from "@/lib/tokens";
import { toCsv } from "@/lib/csv";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user || !(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Not authorised." }, { status: 403 });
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

  const { data: batch, error: batchError } = await admin
    .from("production_batches")
    .insert({
      batch_name: parsed.data.batchName,
      total_tags: parsed.data.count,
      created_by: user.id,
    })
    .select("id, batch_name")
    .single();

  if (batchError || !batch) {
    console.error("batch creation failed", batchError);
    return NextResponse.json({ error: "The production batch could not be created." }, { status: 500 });
  }

  const expiresAt = new Date();
  expiresAt.setFullYear(expiresAt.getFullYear() + 2);

  const created: Array<{ tagId: string; token: string; code: string }> = [];

  for (let index = 0; index < parsed.data.count; index += 1) {
    const code = generateActivationCode();
    let inserted: { id: string; token: string } | null = null;

    for (let attempt = 0; attempt < 4 && !inserted; attempt += 1) {
      const { data, error } = await admin
        .from("tags")
        .insert({
          token: generateToken(),
          status: "unassigned",
          batch_id: batch.id,
          activation_code_hash: hashActivationCode(code),
          activation_expires_at: expiresAt.toISOString(),
        })
        .select("id, token")
        .single();

      if (!error) {
        inserted = data;
      } else if (error.code !== "23505") {
        console.error("tag creation failed", error);
        return NextResponse.json(
          { error: `${created.length} tags were created before an error occurred. Generate a new batch for the rest.` },
          { status: 500 },
        );
      }
    }

    if (!inserted) {
      return NextResponse.json({ error: "Could not allocate a unique tag token. Please retry." }, { status: 500 });
    }

    created.push({ tagId: inserted.id, token: inserted.token, code });
  }

  const csv = toCsv([
    ["batch", "tag_id", "token", "public_url", "activation_code", "activation_expires_at", "nfc_uid"],
    ...created.map((tag) => [
      batch.batch_name,
      tag.tagId,
      tag.token,
      `${env.siteUrl}/b/${tag.token}`,
      tag.code,
      expiresAt.toISOString(),
      "",
    ]),
  ]);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bagid-${batch.batch_name.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
