import Link from "next/link";
import type { Metadata } from "next";
import { CheckCheck, ExternalLink, Mail, MailOpen } from "lucide-react";
import { PageHeader, EmptyState, buttonClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { one } from "@/lib/relations";
import type { ContactMessageRow } from "@/lib/types";
import { markAllMessagesReadAction, markMessageReadAction } from "@/app/actions/tags";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Inbox", robots: { index: false, follow: false } };

export default async function MessagesPage() {
  await requireUser("/dashboard/messages");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("contact_messages")
    .select(
      "id, sender_name, sender_email, message, created_at, read_at, luggage_profiles(luggage_name, tag_id, tags(token))",
    )
    .order("created_at", { ascending: false })
    .limit(100);

  const messages = (data ?? []).map((message) => ({
    ...message,
    luggage_profiles: one(
      message.luggage_profiles as unknown as ContactMessageRow["luggage_profiles"] | NonNullable<ContactMessageRow["luggage_profiles"]>[],
    ),
  })) as ContactMessageRow[];

  const unread = messages.filter((message) => !message.read_at).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inbox"
        title="Messages from finders"
        body="Every message sent from a public luggage profile arrives here. Sender details are only visible to you."
        actions={
          unread > 0 ? (
            <form action={markAllMessagesReadAction}>
              <SubmitButton variant="secondary" size="sm" pendingLabel="Marking…">
                <CheckCheck size={14} aria-hidden />
                Mark all read
              </SubmitButton>
            </form>
          ) : null
        }
      />

      {!env.resendKey ? (
        <p className="rounded-field border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-muted">
          Email notifications are not configured. Messages are still saved here — check back after a trip.
        </p>
      ) : null}

      {error ? (
        <p className="rounded-field border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
          The inbox could not be loaded. Make sure the database migrations have been applied.
        </p>
      ) : null}

      {messages.length === 0 && !error ? (
        <EmptyState
          icon={<Mail size={20} aria-hidden />}
          title="No messages yet"
          body="When someone finds your luggage and uses the contact form, their message appears here with the details they shared."
          action={
            <Link href="/dashboard" className={buttonClass("secondary", "md")}>
              Back to your tags
            </Link>
          }
        />
      ) : null}

      <div className="space-y-3">
        {messages.map((message) => {
          const luggage = message.luggage_profiles;
          const token = luggage ? one((luggage.tags as unknown as { token: string } | { token: string }[] | null))?.token : null;
          const unreadMessage = !message.read_at;

          return (
            <article
              key={message.id}
              className={`card p-4 sm:p-5 ${unreadMessage ? "border-accent/30" : ""}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full ${
                      unreadMessage ? "bg-accent-soft text-accent" : "bg-canvas text-muted"
                    }`}
                  >
                    <MailOpen size={16} aria-hidden />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-semibold text-ink">{message.sender_name}</p>
                      {unreadMessage ? (
                        <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-white">
                          New
                        </span>
                      ) : null}
                    </div>
                    <a
                      href={`mailto:${message.sender_email}`}
                      className="text-[12px] text-muted underline-offset-4 hover:text-ink hover:underline"
                    >
                      {message.sender_email}
                    </a>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-muted">
                  <time dateTime={message.created_at}>{formatDateTime(message.created_at)}</time>
                  {token ? (
                    <Link
                      href={`/b/${token}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                    >
                      Profile <ExternalLink size={11} aria-hidden />
                    </Link>
                  ) : null}
                </div>
              </div>

              <p className="mt-3 whitespace-pre-line text-[13.5px] leading-relaxed text-body">{message.message}</p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                <span className="text-[11px] text-muted">
                  About {luggage?.luggage_name ?? "a luggage profile"}
                </span>
                {unreadMessage ? (
                  <form action={markMessageReadAction}>
                    <input type="hidden" name="messageId" value={message.id} />
                    <SubmitButton variant="ghost" size="sm" pendingLabel="Marking…" className="text-[12px]">
                      <CheckCheck size={13} aria-hidden />
                      Mark as read
                    </SubmitButton>
                  </form>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                    <CheckCheck size={12} aria-hidden /> Read
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
