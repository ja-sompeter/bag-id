import { env } from "@/lib/env";

export type NotificationResult = "sent" | "skipped" | "failed";

/**
 * Sends a new-message notification when RESEND_API_KEY and
 * NOTIFICATION_FROM_EMAIL are configured. Without them the message is still
 * stored in the owner's inbox and this returns "skipped" — never claim otherwise.
 */
export async function notifyOwnerByEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<NotificationResult> {
  if (!env.resendKey || !env.notificationFrom) return "skipped";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.notificationFrom,
        to: input.to,
        subject: input.subject,
        text: input.text,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      console.error("Email notification failed", response.status);
      return "failed";
    }
    return "sent";
  } catch (error) {
    console.error("Email notification error", error);
    return "failed";
  }
}
