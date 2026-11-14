import Link from "next/link";
import { AlertTriangle, ArrowRight, Mail, Plus, Tags, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader, Stat, EmptyState, Alert } from "@/components/ui";
import { TagCard } from "@/components/tag-card";
import { buttonClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { one } from "@/lib/relations";
import { env } from "@/lib/env";
import type { TagListRow } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ password?: string }>;
}) {
  const params = await searchParams;
  const user = await requireUser();
  const supabase = await createClient();

  const [{ data: profile }, { data: tagData, error }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase
      .from("tags")
      .select(
        "id, token, status, created_at, updated_at, activated_at, luggage_profiles(id, luggage_name, luggage_type, destination_city, destination_country, is_lost, updated_at, privacy_settings(allow_contact_form))",
      )
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const tags = (tagData ?? []).map((tag) => ({
    ...tag,
    luggage_profiles: one(
      tag.luggage_profiles as unknown as TagListRow["luggage_profiles"] | TagListRow["luggage_profiles"][],
    ),
  })) as TagListRow[];

  const active = tags.filter((tag) => tag.status === "active" && !one(tag.luggage_profiles)?.is_lost).length;
  const inactive = tags.filter((tag) => tag.status === "inactive" || tag.status === "revoked").length;
  const lost = tags.filter((tag) => tag.status === "lost" || Boolean(one(tag.luggage_profiles)?.is_lost)).length;
  const firstName = (profile?.full_name || user.email || "there").trim().split(/\s+/)[0];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Dashboard"
        title={`Welcome back, ${firstName}`}
        body="Manage your BAG ID tags, keep your luggage profiles current and read messages from finders."
        actions={
          <Link href="/dashboard/activate" className={buttonClass("primary", "md")}>
            <Plus size={16} aria-hidden />
            Activate a tag
          </Link>
        }
      />

      {params.password === "updated" ? <Alert tone="success">Your password has been updated.</Alert> : null}
      {error ? (
        <Alert tone="error">
          We could not load your tags. Check that the database migrations have been applied.
        </Alert>
      ) : null}
      {!env.resendKey ? (
        <div className="flex items-start gap-2.5 rounded-field border border-line bg-surface px-4 py-3 text-xs text-muted">
          <Mail size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden />
          Messages from finders appear in your inbox. Email notifications are not configured, so nothing is sent to
          your inbox email yet.
        </div>
      ) : null}

      <section aria-label="Tag statistics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Tags" value={tags.length} hint="Registered to your account" />
        <Stat label="Active" value={active} hint="Visible to finders" />
        <Stat label="Inactive" value={inactive} hint="Hidden from finders" />
        <Stat label="Lost" value={lost} hint="Lost mode is on" accent={lost > 0} />
      </section>

      <section aria-label="Your luggage" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-[17px] font-semibold">Your luggage</h2>
            <p className="mt-1 text-[13px] text-muted">
              {tags.length === 0 ? "No tags yet." : `${tags.length} ${tags.length === 1 ? "tag" : "tags"} registered.`}
            </p>
          </div>
          {tags.length > 0 ? (
            <Link href="/dashboard/messages" className="inline-flex items-center gap-1 text-[12.5px] font-medium text-accent hover:underline">
              Open inbox <ArrowRight size={13} aria-hidden />
            </Link>
          ) : null}
        </div>

        {tags.length === 0 ? (
          <EmptyState
            icon={<Tags size={20} aria-hidden />}
            title="Activate your first BAG ID tag"
            body="Have your tag nearby. Enter the activation code printed with it, name your luggage and your public profile is live."
            action={
              <Link href="/dashboard/activate" className={buttonClass("primary", "md")}>
                <Plus size={16} aria-hidden />
                Activate a tag
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {tags.map((tag) => (
              <TagCard key={tag.id} tag={tag} />
            ))}
          </div>
        )}
      </section>

      {lost > 0 ? (
        <div className="flex items-start gap-3 rounded-card border border-danger/20 bg-danger-soft px-4 py-3.5">
          <TriangleAlert size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden />
          <div>
            <p className="text-[13px] font-semibold text-danger">
              {lost === 1 ? "One luggage profile is marked lost" : `${lost} luggage profiles are marked lost`}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-danger/80">
              Its public profile shows a lost notice and puts the contact button first. Mark it as found once it is
              back with you.
            </p>
          </div>
        </div>
      ) : null}

      {tags.length > 0 && inactive > 0 ? (
        <div className="flex items-start gap-2.5 text-xs text-muted">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />
          Inactive or revoked tags show a neutral page instead of your profile.
        </div>
      ) : null}
    </div>
  );
}
