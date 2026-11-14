import Link from "next/link";
import type { Metadata } from "next";
import { Activity, ArrowRight, Boxes, Users } from "lucide-react";
import { Alert, PageHeader, Stat, buttonClass } from "@/components/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/format";
import { one } from "@/lib/relations";
import { TAG_STATUS_LABEL, type TagStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Admin overview", robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!isServiceRoleConfigured()) {
    return (
      <Alert tone="error" title="Service role key missing">
        Admin tools need SUPABASE_SERVICE_ROLE_KEY in .env.local. It is read on the server only and must never be
        exposed to the browser.
      </Alert>
    );
  }

  const admin = createAdminClient();

  const [{ data: tagRows, error: tagsError }, { count: customers }, { data: logs }, { data: batches }] =
    await Promise.all([
      admin.from("tags").select("status, luggage_profiles(is_lost)"),
      admin.from("profiles").select("id", { count: "exact", head: true }),
      admin
        .from("production_logs")
        .select("id, status, nfc_uid, error_message, created_at, tags(token)")
        .order("created_at", { ascending: false })
        .limit(6),
      admin
        .from("production_batches")
        .select("id, batch_name, total_tags, created_at")
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

  const inventory = (tagRows ?? []) as unknown as Array<{
    status: TagStatus;
    luggage_profiles: { is_lost: boolean } | { is_lost: boolean }[] | null;
  }>;

  const counts = inventory.reduce<Record<string, number>>((accumulator, row) => {
    accumulator[row.status] = (accumulator[row.status] ?? 0) + 1;
    return accumulator;
  }, {});

  const lostCount = inventory.filter((row) => one(row.luggage_profiles)?.is_lost).length;
  const total = inventory.length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Operations"
        title="BAG ID admin"
        body="Production batches, tag inventory and activation status. Every action here uses the service role on the server."
        actions={
          <Link href="/admin/tags" className={buttonClass("primary", "md")}>
            <Boxes size={16} aria-hidden />
            Manage tags
          </Link>
        }
      />

      {tagsError ? <Alert tone="error">Tag statistics could not be loaded: {tagsError.message}</Alert> : null}

      <section aria-label="Inventory" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total tags" value={total} hint="All production records" />
        <Stat label="Active" value={counts.active ?? 0} hint="Visible public profiles" accent />
        <Stat label="Unassigned" value={(counts.unassigned ?? 0) + (counts.pending_activation ?? 0)} hint="Ready to sell" />
        <Stat label="Inactive / revoked" value={(counts.inactive ?? 0) + (counts.revoked ?? 0)} />
        <Stat label="Lost" value={lostCount} hint="Lost mode is on" />
        <Stat label="Pending" value={counts.pending_activation ?? 0} />
        <Stat label="Customers" value={customers ?? 0} hint="Registered accounts" />
        <div className="rounded-card border border-line bg-ink px-4 py-4 text-white sm:px-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50">Activation rate</p>
          <p className="mt-2 font-display text-3xl font-semibold">
            {total === 0 ? "0%" : `${Math.round(((counts.active ?? 0) + (counts.inactive ?? 0) + (counts.revoked ?? 0)) / total * 100)}%`}
          </p>
          <p className="mt-1 text-xs text-white/50">Claimed tags vs inventory</p>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="text-[14px] font-semibold">Recent batches</h2>
              <p className="mt-0.5 text-[11px] text-muted">Created from this dashboard or the production API.</p>
            </div>
            <Boxes size={16} className="text-muted" aria-hidden />
          </div>

          <div className="divide-y divide-line">
            {(batches ?? []).length === 0 ? (
              <p className="px-5 py-6 text-[13px] text-muted">No batches yet.</p>
            ) : (
              (batches ?? []).map((batch) => (
                <div key={batch.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-ink">{batch.batch_name}</p>
                    <p className="mt-0.5 text-[11px] text-muted">{formatDateTime(batch.created_at)}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-medium">
                    {batch.total_tags} tags
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="text-[14px] font-semibold">Production history</h2>
              <p className="mt-0.5 text-[11px] text-muted">Written, verified and locked tag records.</p>
            </div>
            <Activity size={16} className="text-muted" aria-hidden />
          </div>

          <div className="divide-y divide-line">
            {(logs ?? []).length === 0 ? (
              <div className="px-5 py-6">
                <p className="text-[13px] text-muted">No production logs yet.</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  The local NFC writer can post results to <code className="text-ink">/api/production/tags</code> with
                  PRODUCTION_API_KEY.
                </p>
              </div>
            ) : (
              (logs ?? []).map((log) => {
                const token = one(
                  log.tags as unknown as { token: string } | { token: string }[] | null,
                )?.token;
                return (
                  <div key={log.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium text-ink">{token ?? "Unknown tag"}</p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {log.nfc_uid ?? "no NFC UID"} · {formatDateTime(log.created_at)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-line bg-canvas px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted">
                      {log.status}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      <section className="card p-5">
        <div className="flex items-start gap-3">
          <Users size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden />
          <div>
            <h2 className="text-[13.5px] font-semibold">Making a customer an admin</h2>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">
              Admin access is denied to anyone whose profile does not have <code>is_admin = true</code>. Grant it in the
              Supabase SQL editor:
            </p>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-ink px-3 py-2 text-[11px] text-white/80">
              {`update public.profiles set is_admin = true where id = '<user-id>';`}
            </pre>
            <Link href="/admin/tags" className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline">
              Go to tag management <ArrowRight size={12} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <p className="text-[11px] text-muted">
        Statuses: {Object.values(TAG_STATUS_LABEL).join(" · ")}
      </p>
    </div>
  );
}
