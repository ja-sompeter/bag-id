"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Input } from "@/components/ui";
import { Alert } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
} from "@/app/actions/auth";
import { t } from "@/lib/i18n";

export function LoginForm({ next }: { next: string }) {
  const [state, formAction] = useActionState(loginAction, null);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state?.success ? <Alert tone="success">{state.success}</Alert> : null}

      <Input
        label={t.auth.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        required
        error={state?.fieldErrors?.email}
      />
      <Input
        label={t.auth.password}
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={state?.fieldErrors?.password}
      />

      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-[12.5px] font-medium text-accent hover:underline">
          {t.auth.forgotLink}
        </Link>
      </div>

      <SubmitButton className="w-full" pendingLabel="Logging in…">
        {t.nav.login}
      </SubmitButton>
    </form>
  );
}

export function RegisterForm() {
  const [state, formAction] = useActionState(registerAction, null);

  if (state?.success) {
    return (
      <div className="space-y-5">
        <Alert tone="success" title="Check your inbox">
          {state.success}
        </Alert>
        <p className="text-[13px] leading-relaxed text-muted">
          The confirmation link expires after a while. If it does not arrive, check your spam folder or request a new
          one by signing up again.
        </p>
        <Link
          href="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-field border border-line-strong bg-surface text-sm font-medium text-ink transition hover:bg-canvas"
        >
          {t.auth.backToLogin}
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}

      <Input
        label={t.auth.fullName}
        name="fullName"
        autoComplete="name"
        placeholder="Peter Novák"
        required
        error={state?.fieldErrors?.fullName}
      />
      <Input
        label={t.auth.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        required
        error={state?.fieldErrors?.email}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label={t.auth.password}
          name="password"
          type="password"
          autoComplete="new-password"
          required
          hint="At least 8 characters."
          error={state?.fieldErrors?.password}
        />
        <Input
          label={t.auth.confirmPassword}
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          error={state?.fieldErrors?.confirmPassword}
        />
      </div>

      <label className="flex items-start gap-3 rounded-field border border-line px-3.5 py-3">
        <input
          type="checkbox"
          name="terms"
          className="mt-0.5 h-4 w-4 rounded border-line-strong text-accent accent-accent"
          required
        />
        <span className="text-[12.5px] leading-relaxed text-body">
          I agree to the{" "}
          <Link href="/terms" className="font-medium text-accent hover:underline">
            Terms
          </Link>{" "}
          and the{" "}
          <Link href="/privacy" className="font-medium text-accent hover:underline">
            Privacy Policy
          </Link>
          .
        </span>
      </label>
      {state?.fieldErrors?.terms ? (
        <p className="text-xs font-medium text-danger">{state.fieldErrors.terms}</p>
      ) : null}

      <SubmitButton className="w-full" pendingLabel="Creating account…">
        Create account
      </SubmitButton>
    </form>
  );
}

export function ForgotForm() {
  const [state, formAction] = useActionState(forgotPasswordAction, null);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state?.success ? <Alert tone="success">{state.success}</Alert> : null}

      <Input
        label={t.auth.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        required
        error={state?.fieldErrors?.email}
      />

      <SubmitButton className="w-full" pendingLabel="Sending…">
        Send reset link
      </SubmitButton>
      <Link href="/login" className="block text-center text-[12.5px] font-medium text-accent hover:underline">
        {t.auth.backToLogin}
      </Link>
    </form>
  );
}

export function ResetForm() {
  const [state, formAction] = useActionState(resetPasswordAction, null);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}

      <Input
        label={t.auth.newPassword}
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint="At least 8 characters."
        error={state?.fieldErrors?.password}
      />
      <Input
        label={t.auth.confirmPassword}
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        error={state?.fieldErrors?.confirmPassword}
      />

      <SubmitButton className="w-full" pendingLabel="Updating…">
        Update password
      </SubmitButton>
    </form>
  );
}
