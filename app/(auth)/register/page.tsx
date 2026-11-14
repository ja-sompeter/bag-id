import Link from "next/link";
import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { RegisterForm } from "@/components/auth-forms";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: false } };

export default function RegisterPage() {
  return (
    <AuthCard
      title={t.auth.registerTitle}
      body={t.auth.registerBody}
      footer={
        <>
          {t.auth.haveAccount}{" "}
          <Link href="/login" className="font-medium text-accent hover:underline">
            {t.nav.login}
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
