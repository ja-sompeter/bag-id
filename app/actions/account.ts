"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { accountSchema } from "@/lib/validation";
import { fieldText, firstIssue, type ActionState } from "@/lib/forms";
import { deleteStoredImage, deleteUserFolder, readImageField, uploadImage } from "@/lib/storage";

export async function updateAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/dashboard/settings");
  const parsed = accountSchema.safeParse({
    fullName: fieldText(formData, "fullName"),
    phone: fieldText(formData, "phone"),
    altContact: fieldText(formData, "altContact"),
    preferredLanguage: fieldText(formData, "preferredLanguage"),
  });
  if (!parsed.success) return firstIssue(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone || null,
      alt_contact: parsed.data.altContact,
      preferred_language: parsed.data.preferredLanguage,
    })
    .eq("id", user.id);

  if (error) return { error: "Your account details could not be saved. Please try again." };

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard");
  return { success: "Account updated." };
}

export async function uploadAvatarAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/dashboard/settings");
  const image = readImageField(formData.get("image"));
  if ("error" in image) return { error: image.error };

  try {
    const supabase = await createClient();
    const { data: profile } = await supabase.from("profiles").select("avatar_url").eq("id", user.id).maybeSingle();
    const oldUrl = profile?.avatar_url ?? null;
    const url = await uploadImage(image.file, user.id, "avatar");
    const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", user.id);
    if (error) {
      await deleteStoredImage(url);
      throw new Error(error.message);
    }
    await deleteStoredImage(oldUrl);

    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard");
    return { success: "Profile photo updated." };
  } catch (error) {
    console.error("avatar upload failed", error);
    return {
      error:
        "The photo could not be uploaded. Check that the media storage bucket exists (run the migrations) and try again.",
    };
  }
}

export async function deleteAccountAction(): Promise<void> {
  const user = await requireUser("/dashboard/settings");
  // Fail before deleting anything if the service key is unavailable.
  const admin = createAdminClient();
  const supabase = await createClient();

  const cleaned = await deleteUserFolder(user.id);
  if (!cleaned) redirect("/dashboard/settings?delete=failed");

  // Revoke tags first so a stale tag can never render a deleted customer's data.
  await admin.from("tags").update({ status: "revoked", owner_id: null }).eq("owner_id", user.id);

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("account deletion failed", error.message);
    redirect("/dashboard/settings?delete=failed");
  }

  try {
    await supabase.auth.signOut();
  } catch {
    // Session is invalid after deletion; the cookie is cleared on the next request.
  }

  redirect("/?account=deleted");
}
