import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { Alert, PageHeader, SectionCard } from "@/components/ui";
import { AccountForm, AvatarUploader, DeleteAccountForm } from "@/components/settings-forms";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Account settings", robots: { index: false, follow: false } };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ delete?: string }>;
}) {
  const user = await requireUser("/dashboard/settings");
  const params = await searchParams;
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, alt_contact, avatar_url, preferred_language")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        body="Your account details are shared across every tag. Contact visibility is controlled per luggage profile."
      />

      {params.delete === "failed" ? (
        <Alert tone="error">
          We could not delete your account. Please try again, or contact hello@bagid.sk if it keeps failing.
        </Alert>
      ) : null}

      <SectionCard title="Account details" description="Used for your profile and for contacting you.">
        <div className="flex items-center justify-between gap-3 rounded-field border border-line bg-canvas/60 px-3.5 py-3">
          <div>
            <p className="text-[12px] font-medium text-ink">Email address</p>
            <p className="mt-0.5 text-xs text-muted">{user.email}</p>
          </div>
          <Lock size={14} className="shrink-0 text-muted" aria-hidden />
        </div>
        <p className="-mt-2 text-[11px] leading-relaxed text-muted">
          Your login email is managed by Supabase Auth. To change it, contact BAG ID support.
        </p>
        <AccountForm
          profile={{
            full_name: profile?.full_name ?? "",
            phone: profile?.phone ?? null,
            alt_contact: profile?.alt_contact ?? null,
            preferred_language: profile?.preferred_language ?? "en",
          }}
        />
      </SectionCard>

      <SectionCard title="Profile photo" description="Shown next to your name on public luggage profiles.">
        <AvatarUploader avatarUrl={profile?.avatar_url ?? null} name={profile?.full_name ?? user.email ?? ""} />
      </SectionCard>

      <SectionCard
        title="Delete account"
        description="Remove your account, luggage profiles and messages."
        className="border-danger/20"
      >
        <DeleteAccountForm />
      </SectionCard>
    </div>
  );
}
