import Link from "next/link";
import type { Metadata } from "next";
import { Alert } from "@/components/ui";
import { AuthCard } from "@/components/auth-card";
import { LoginForm } from "@/components/auth-forms";
import { safeNext } from "@/lib/forms";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: "Log in", robots: { index: false, follow: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);

  return (
    <AuthCard
      title={t.auth.loginTitle}
      body={t.auth.loginBody}
      footer={
        <>
          {t.auth.noAccount}{" "}
          <Link href="/register" className="font-medium text-accent hover:underline">
            {t.nav.start}
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        {params.error === "link" ? (
          <Alert tone="error">
            That link is invalid or has expired. Request a new one from the{" "}
            <Link href="/forgot-password">password reset page</Link>.
          </Alert>
        ) : null}
        <LoginForm next={next} />
      </div>
    </AuthCard>
  );
}
