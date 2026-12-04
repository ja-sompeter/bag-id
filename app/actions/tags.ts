"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { activationSchema, luggageSchema } from "@/lib/validation";
import { fieldChecked, fieldOptional, fieldText, firstIssue, type ActionState } from "@/lib/forms";
import { hashActivationCode } from "@/lib/tokens";
import { rateLimit } from "@/lib/rate-limit";
import { uploadImage, readImageField, deleteStoredImage } from "@/lib/storage";
import { one } from "@/lib/relations";
import type { LuggageType } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function ownedLuggage(profileId: string, tagId: string) {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("luggage_profiles")
    .select("id, tag_id, owner_id, luggage_name, image_url, tags(token)")
    .eq("id", profileId)
    .eq("tag_id", tagId)
    .eq("owner_id", user.id)
    .maybeSingle();

  return data
    ? {
        user,
        supabase,
        imageUrl: data.image_url as string | null,
        token: one((data.tags as unknown as { token: string } | { token: string }[] | null))?.token ?? null,
      }
    : null;
}

export async function activateTagAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/dashboard/activate");

  if (!rateLimit(`activate:${user.id}`, 8, 10 * 60_000)) {
    return { error: "Too many activation attempts. Wait a few minutes and try again." };
  }

  const parsed = activationSchema.safeParse({
    code: fieldText(formData, "code"),
    luggageName: fieldText(formData, "luggageName"),
    luggageType: fieldText(formData, "luggageType"),
  });
  if (!parsed.success) return firstIssue(parsed.error);

  try {
    const admin = createAdminClient();

    // Verification tries the current pepper first, then any previous pepper kept for a
    // rotation window, so a rotated pepper cannot silently invalidate printed codes.
    // The outcome and messages are identical whichever pepper matched; neither the code,
    // the pepper nor the hash is logged.
    let result: { ok: boolean; error?: string; tag_id?: string } | null = null;

    for (const pepper of env.activationVerificationPeppers) {
      const { data, error } = await admin.rpc("activate_tag", {
        p_code_hash: hashActivationCode(parsed.data.code, pepper),
        p_owner: user.id,
        p_luggage_name: parsed.data.luggageName,
        p_luggage_type: parsed.data.luggageType,
      });

      if (error) {
        console.error("activate_tag failed", { code: error.code, message: error.message });
        return { error: "We could not activate this tag right now. Please try again shortly." };
      }

      result = data as { ok: boolean; error?: string; tag_id?: string };
      if (result.ok || result.error === "expired") break;
    }

    if (!result) {
      return { error: "We could not activate this tag right now. Please try again shortly." };
    }

    if (!result.ok) {
      return {
        error:
          result.error === "expired"
            ? "That activation code has expired. Contact us and we will issue a new one."
            : "That activation code is not valid, or the tag has already been activated. Check the code and try again.",
      };
    }

    revalidatePath("/dashboard");
    redirect(`/dashboard/tags/${result.tag_id}/edit?activated=1`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    return {
      error:
        "Activation needs the server-side Supabase service key. Add SUPABASE_SERVICE_ROLE_KEY to .env.local and restart the app.",
    };
  }
}

export async function updateLuggageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tagId = fieldText(formData, "tagId");
  const profileId = fieldText(formData, "profileId");
  if (!UUID.test(tagId) || !UUID.test(profileId)) return { error: "That luggage profile could not be found." };

  const parsed = luggageSchema.safeParse({
    fullName: fieldText(formData, "fullName"),
    contactEmail: fieldText(formData, "contactEmail"),
    phone: fieldText(formData, "phone"),
    altContact: fieldText(formData, "altContact"),
    luggageName: fieldText(formData, "luggageName"),
    luggageType: fieldText(formData, "luggageType"),
    brand: fieldText(formData, "brand"),
    colour: fieldText(formData, "colour"),
    size: fieldText(formData, "size"),
    description: fieldText(formData, "description"),
    distinguishingFeatures: fieldText(formData, "distinguishingFeatures"),
    departureCity: fieldText(formData, "departureCity"),
    departureCountry: fieldText(formData, "departureCountry"),
    destinationCity: fieldText(formData, "destinationCity"),
    destinationCountry: fieldText(formData, "destinationCountry"),
    airline: fieldText(formData, "airline"),
    flightNumber: fieldText(formData, "flightNumber"),
    departureDate: fieldText(formData, "departureDate"),
    returnDate: fieldText(formData, "returnDate"),
    travelNotes: fieldText(formData, "travelNotes"),
  });
  if (!parsed.success) return firstIssue(parsed.error);

  const owned = await ownedLuggage(profileId, tagId);
  if (!owned) return { error: "That luggage profile is not part of your account." };

  const { supabase, user } = owned;
  const data = parsed.data;

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: data.fullName,
      contact_email: data.contactEmail,
      phone: data.phone || null,
      alt_contact: data.altContact,
    })
    .eq("id", user.id);

  const { error: luggageError } = await supabase
    .from("luggage_profiles")
    .update({
      luggage_name: data.luggageName,
      luggage_type: data.luggageType as LuggageType,
      brand: data.brand,
      colour: data.colour,
      size: data.size,
      description: data.description,
      distinguishing_features: data.distinguishingFeatures,
      is_lost: fieldChecked(formData, "isLost"),
      lost_message: fieldOptional(formData, "lostMessage"),
      departure_city: data.departureCity,
      departure_country: data.departureCountry,
      destination_city: data.destinationCity,
      destination_country: data.destinationCountry,
      airline: data.airline,
      flight_number: data.flightNumber,
      departure_date: data.departureDate,
      return_date: data.returnDate,
      travel_notes: data.travelNotes,
    })
    .eq("id", profileId);

  const { error: privacyError } = await supabase
    .from("privacy_settings")
    .update({
      show_owner_name: fieldChecked(formData, "showOwnerName"),
      show_avatar: fieldChecked(formData, "showAvatar"),
      show_email: fieldChecked(formData, "showEmail"),
      show_phone: fieldChecked(formData, "showPhone"),
      show_alt_contact: fieldChecked(formData, "showAltContact"),
      show_luggage_details: fieldChecked(formData, "showLuggageDetails"),
      show_travel_details: fieldChecked(formData, "showTravelDetails"),
      show_airline: fieldChecked(formData, "showAirline"),
      show_flight_number: fieldChecked(formData, "showFlightNumber"),
      show_travel_dates: fieldChecked(formData, "showTravelDates"),
      allow_contact_form: fieldChecked(formData, "allowContactForm"),
      auto_hide_expired_travel: fieldChecked(formData, "autoHideExpiredTravel"),
    })
    .eq("luggage_profile_id", profileId);

  if (profileError || luggageError || privacyError) {
    console.error("updateLuggage failed", {
      profile: profileError?.message,
      luggage: luggageError?.message,
      privacy: privacyError?.message,
    });
    return { error: "Some changes could not be saved. Please try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/tags/${tagId}/edit`);
  if (owned.token) revalidatePath(`/b/${owned.token}`);
  revalidatePath("/dashboard/messages");

  return { success: "Changes saved. Your public profile is up to date." };
}

export async function setLostModeAction(formData: FormData): Promise<void> {
  const profileId = fieldText(formData, "profileId");
  const isLost = fieldText(formData, "isLost") === "true";
  if (!UUID.test(profileId)) return;

  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("luggage_profiles")
    .select("id, tags(token)")
    .eq("id", profileId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!data) return;

  const { error } = await supabase
    .from("luggage_profiles")
    .update({ is_lost: isLost })
    .eq("id", profileId)
    .eq("owner_id", user.id);
  if (error) console.error("lost mode update failed", error.message);

  const token = one((data.tags as unknown as { token: string } | { token: string }[] | null))?.token;
  revalidatePath("/dashboard");
  if (token) revalidatePath(`/b/${token}`);
}

export async function setTagStatusAction(formData: FormData): Promise<void> {
  const tagId = fieldText(formData, "tagId");
  const nextStatus = fieldText(formData, "nextStatus");
  if (!UUID.test(tagId) || !["active", "inactive", "revoked"].includes(nextStatus)) return;

  const user = await requireUser();
  const admin = createAdminClient();
  const { data: tag } = await admin
    .from("tags")
    .select("id, token, owner_id, status")
    .eq("id", tagId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!tag) return;
  // Revocation is terminal for owners; a crafted request must not revive it.
  if (tag.status === "revoked" && nextStatus !== "revoked") return;

  const { error } = await admin.from("tags").update({ status: nextStatus }).eq("id", tagId).eq("owner_id", user.id);
  if (error) console.error("tag status update failed", error.message);

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/tags/${tagId}/edit`);
  revalidatePath(`/b/${tag.token}`);
}

export async function uploadLuggageImageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profileId = fieldText(formData, "profileId");
  const tagId = fieldText(formData, "tagId");
  if (!UUID.test(profileId) || !UUID.test(tagId)) return { error: "That luggage profile could not be found." };

  const image = readImageField(formData.get("image"));
  if ("error" in image) return { error: image.error };

  const owned = await ownedLuggage(profileId, tagId);
  if (!owned) return { error: "That luggage profile is not part of your account." };

  try {
    const oldUrl = owned.imageUrl;
    const url = await uploadImage(image.file, owned.user.id, "luggage");
    const { error } = await owned.supabase
      .from("luggage_profiles")
      .update({ image_url: url })
      .eq("id", profileId);
    if (error) {
      await deleteStoredImage(url);
      throw new Error(error.message);
    }
    await deleteStoredImage(oldUrl);

    revalidatePath(`/dashboard/tags/${tagId}/edit`);
    revalidatePath("/dashboard");
    if (owned.token) revalidatePath(`/b/${owned.token}`);
    return { success: "Luggage photo updated." };
  } catch (error) {
    console.error("luggage image upload failed", error);
    return {
      error:
        "The photo could not be uploaded. Check that the media storage bucket exists (run the migrations) and try again.",
    };
  }
}

export async function removeLuggageImageAction(formData: FormData): Promise<void> {
  const profileId = fieldText(formData, "profileId");
  const tagId = fieldText(formData, "tagId");
  if (!UUID.test(profileId) || !UUID.test(tagId)) return;

  const owned = await ownedLuggage(profileId, tagId);
  if (!owned) return;

  const { error } = await owned.supabase.from("luggage_profiles").update({ image_url: null }).eq("id", profileId);
  if (error) {
    console.error("luggage image removal failed", error.message);
    return;
  }
  await deleteStoredImage(owned.imageUrl);
  revalidatePath(`/dashboard/tags/${tagId}/edit`);
  if (owned.token) revalidatePath(`/b/${owned.token}`);
}

export async function markMessageReadAction(formData: FormData): Promise<void> {
  const messageId = fieldText(formData, "messageId");
  if (!UUID.test(messageId)) return;

  await requireUser("/dashboard/messages");
  const supabase = await createClient();
  const { error } = await supabase
    .from("contact_messages")
    .update({ read_at: new Date().toISOString() })
    .eq("id", messageId);
  if (error) console.error("mark message read failed", error.message);
  revalidatePath("/dashboard/messages");
  revalidatePath("/dashboard");
}

export async function markAllMessagesReadAction(): Promise<void> {
  await requireUser("/dashboard/messages");
  const supabase = await createClient();
  const { error } = await supabase
    .from("contact_messages")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);
  if (error) console.error("mark all messages read failed", error.message);
  revalidatePath("/dashboard/messages");
  revalidatePath("/dashboard");
}

