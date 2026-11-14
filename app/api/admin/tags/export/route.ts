import { NextResponse } from "next/server";
import { currentUser, isAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { toCsv } from "@/lib/csv";
import { one } from "@/lib/relations";

export async function GET() {
  const user = await currentUser();
  if (!user || !(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Not authorised." }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("tags")
    .select(
      "id, token, status, nfc_uid, created_at, activated_at, activation_expires_at, profiles(full_name), production_batches(batch_name)",
    )
    .order("created_at", { ascending: false })
    .limit(10000);

  if (error) {
    return NextResponse.json({ error: "The export could not be generated." }, { status: 500 });
  }

  const csv = toCsv([
    ["tag_id", "token", "public_url", "status", "batch", "owner", "nfc_uid", "created_at", "activated_at", "activation_expires_at"],
    ...(data ?? []).map((tag) => {
      const owner = one(tag.profiles as unknown as { full_name: string } | { full_name: string }[] | null);
      const batch = one(
        tag.production_batches as unknown as { batch_name: string } | { batch_name: string }[] | null,
      );
      return [
        tag.id,
        tag.token,
        `${env.siteUrl}/b/${tag.token}`,
        tag.status,
        batch?.batch_name ?? "",
        owner?.full_name ?? "",
        tag.nfc_uid ?? "",
        tag.created_at,
        tag.activated_at ?? "",
        tag.activation_expires_at ?? "",
      ];
    }),
  ]);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bagid-tags-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
