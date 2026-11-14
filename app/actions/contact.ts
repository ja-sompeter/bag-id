"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { contactSchema } from "@/lib/validation";
import { fieldText, firstIssue, type ActionState } from "@/lib/forms";
import { hashIp } from "@/lib/tokens";
import { env } from "@/lib/env";
import { notifyOwnerByEmail } from "@/lib/notify";
import { t } from "@/lib/i18n";

export async function submitContactAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = contactSchema.safeParse({
    token: fieldText(formData, "token"),
    senderName: fieldText(formData, "senderName"),
    senderEmail: fieldText(formData, "senderEmail"),
    message: fieldText(formData, "message"),
  });
  if (!parsed.success) return firstIssue(parsed.error);

  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const ipHash = hashIp(forwarded, env.contactSalt);

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("submit_contact_message", {
      p_token: parsed.data.token,
      p_name: parsed.data.senderName,
      p_email: parsed.data.senderEmail,
      p_message: parsed.data.message,
      p_ip_hash: ipHash,
    });

    if (error) {
      console.error("submit_contact_message failed", { code: error.code, message: error.message });
      return { error: "The contact form is temporarily unavailable. Please try again in a moment." };
    }

    const result = data as {
      ok: boolean;
      error?: string;
      owner_id?: string;
      luggage_name?: string;
    };

    if (!result.ok) {
      return {
        error:
          result.error === "rate_limited"
            ? "You have sent several messages already. Please wait a few minutes before trying again."
            : result.error === "disabled"
              ? "The owner has turned off the contact form for this luggage."
              : "This luggage profile is not accepting messages right now.",
      };
    }

    if (result.owner_id && result.luggage_name) {
      try {
        const { data: owner } = await admin.auth.admin.getUserById(result.owner_id);
        if (owner.user?.email) {
          await notifyOwnerByEmail({
            to: owner.user.email,
            subject: `New BAG ID message about ${result.luggage_name}`,
            text: [
              `Someone found your luggage profile “${result.luggage_name}”.`,
              "",
              `From: ${parsed.data.senderName} <${parsed.data.senderEmail}>`,
              "",
              parsed.data.message,
              "",
              "Reply directly to the finder or reply through your BAG ID dashboard.",
            ].join("\n"),
          });
        }
      } catch (notifyError) {
        // The message is already stored; a failed notification must not fail the form.
        console.error("owner notification skipped", notifyError);
      }
    }

    return { success: t.publicProfile.sentBody };
  } catch (error) {
    console.error("contact form error", error);
    return { error: "The contact form is temporarily unavailable. Please try again in a moment." };
  }
}
