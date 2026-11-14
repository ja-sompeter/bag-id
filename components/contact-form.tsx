"use client";

import { useActionState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { Alert, Input, Textarea } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { submitContactAction } from "@/app/actions/contact";
import { t } from "@/lib/i18n";

export function ContactForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(submitContactAction, null);

  if (state?.success) {
    return (
      <div className="rounded-card border border-success/20 bg-success-soft p-5 text-center">
        <CheckCircle2 size={26} className="mx-auto text-success" aria-hidden />
        <p className="mt-3 text-[15px] font-semibold text-success">{t.publicProfile.sentTitle}</p>
        <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-success/90">{state.success}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3.5">
      <input type="hidden" name="token" value={token} />
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}

      <Input
        label={t.publicProfile.name}
        name="senderName"
        autoComplete="name"
        placeholder="Your name"
        required
        error={state?.fieldErrors?.senderName}
      />
      <Input
        label={t.publicProfile.email}
        name="senderEmail"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        required
        hint="Shared with the owner so they can reply."
        error={state?.fieldErrors?.senderEmail}
      />
      <Textarea
        label={t.publicProfile.message}
        name="message"
        rows={4}
        placeholder="I found this bag at Barcelona airport, terminal 1, near baggage claim."
        required
        error={state?.fieldErrors?.message ?? state?.fieldErrors?.form}
      />

      <SubmitButton className="w-full" size="lg" pendingLabel={t.publicProfile.sending}>
        <Send size={16} aria-hidden />
        {t.publicProfile.send}
      </SubmitButton>
      <p className="text-center text-[11px] leading-relaxed text-muted">
        Your message goes straight to the owner&apos;s private BAG ID inbox.
      </p>
    </form>
  );
}
