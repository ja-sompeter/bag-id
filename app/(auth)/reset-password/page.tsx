import Link from "next/link";
import type { Metadata } from "next";
import { Alert } from "@/components/ui";
import { AuthCard } from "@/components/auth-card";
import { ResetForm } from "@/components/auth-forms";
import { currentUser } from "@/lib/auth";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

export default async function ResetPasswordPage() {
  const user = await currentUser();

  if (!user) {
    return (
      <AuthCard title={t.auth.resetTitle} body={t.auth.resetBody}>
        <div className="space-y-5">
          <Alert tone="error">
            This page needs a valid reset link. Open the newest link from your email, or request a new one.
          </Alert>
          <Link
            href="/forgot-password"
            className="inline-flex h-11 w-full items-center justify-center rounded-field bg-accent text-sm font-medium text-white transition hover:bg-accent-strong"
          >
            Request a new link
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t.auth.resetTitle} body={t.auth.resetBody} footer={<>{user.email}</>}>
      <ResetForm />
    </AuthCard>
  );
}
