"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { fieldText } from "@/lib/forms";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function adminSetTagStatusAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const tagId = fieldText(formData, "tagId");
  const nextStatus = fieldText(formData, "nextStatus");
  if (!UUID.test(tagId) || !["active", "inactive", "revoked"].includes(nextStatus)) return;

  const admin = createAdminClient();
  const { data: tag } = await admin.from("tags").select("token").eq("id", tagId).maybeSingle();
  if (!tag) return;

  await admin.from("tags").update({ status: nextStatus }).eq("id", tagId);

  revalidatePath("/admin");
  revalidatePath("/admin/tags");
  revalidatePath(`/b/${tag.token}`);
}

/**
 * Support tool: links an unassigned tag to an existing account without the
 * activation code. Deliberately manual — it needs the customer's user id.
 */
export async function adminAssignTagAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const token = fieldText(formData, "token");
  const ownerId = fieldText(formData, "userId");
  const luggageName = fieldText(formData, "luggageName") || "My luggage";

  if (!/^[A-Za-z0-9]{8,64}$/.test(token) || !UUID.test(ownerId) || luggageName.length > 80) return;

  const admin = createAdminClient();
  const [{ data: tag }, { data: profile }] = await Promise.all([
    admin.from("tags").select("id, token, status").eq("token", token).maybeSingle(),
    admin.from("profiles").select("id").eq("id", ownerId).maybeSingle(),
  ]);

  if (!tag || !profile || !["unassigned", "pending_activation"].includes(tag.status)) return;

  const { data: luggage, error: luggageError } = await admin
    .from("luggage_profiles")
    .insert({
      tag_id: tag.id,
      owner_id: ownerId,
      luggage_name: luggageName,
      luggage_type: "suitcase",
    })
    .select("id")
    .single();

  if (luggageError || !luggage) return;

  const { error: privacyError } = await admin
    .from("privacy_settings")
    .insert({ luggage_profile_id: luggage.id });

  if (privacyError) {
    await admin.from("luggage_profiles").delete().eq("id", luggage.id);
    return;
  }

  const { error: tagError } = await admin
    .from("tags")
    .update({
      owner_id: ownerId,
      status: "active",
      activated_at: new Date().toISOString(),
      activation_code_hash: null,
      activation_expires_at: null,
    })
    .eq("id", tag.id);

  if (tagError) {
    await admin.from("luggage_profiles").delete().eq("id", luggage.id);
    return;
  }

  revalidatePath("/admin");
  revalidatePath("/admin/tags");
  revalidatePath(`/b/${tag.token}`);
}
