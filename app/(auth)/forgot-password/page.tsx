import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { ForgotForm } from "@/components/auth-forms";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: "Reset password", robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthCard title={t.auth.forgotTitle} body={t.auth.forgotBody}>
      <ForgotForm />
    </AuthCard>
  );
}
