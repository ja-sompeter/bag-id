import Link from "next/link";
import type { Metadata } from "next";
import { Download, ExternalLink, Plus, Search } from "lucide-react";
import { Alert, Input, PageHeader, SectionCard, StatusBadge, buttonClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { GenerateTags } from "@/components/generate-tags";
import { ReissueBatchButton } from "@/components/reissue-batch-button";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { createAdminClient, isServiceRoleConfigured } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/format";
import { one } from "@/lib/relations";
import { adminAssignTagAction, adminSetTagStatusAction } from "@/app/actions/admin";
import type { AdminTagRow, TagStatus } from "@/lib/types";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Admin tags", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminTagsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  if (!isServiceRoleConfigured()) {
    return (
      <Alert tone="error" title="Service role key missing">
        Add SUPABASE_SERVICE_ROLE_KEY to .env.local before using tag management.
      </Alert>
    );
  }

  const { q = "" } = await searchParams;
  const search = q.trim();
  const admin = createAdminClient();

  let query = admin
    .from("tags")
    .select(
      "id, token, status, nfc_uid, created_at, activated_at, activation_expires_at, profiles(full_name), production_batches(id, batch_name, code_generation)",
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (search) {
    query = UUID.test(search) ? query.eq("id", search) : query.ilike("token", `%${search}%`);
  }

  const { data, error } = await query;

  const tags = (data ?? []).map((tag) => ({
    ...tag,
    profiles: one(tag.profiles as unknown as { full_name: string } | { full_name: string }[] | null),
    production_batches: one(
      tag.production_batches as unknown as
        | { id: string; batch_name: string; code_generation: number }
        | { id: string; batch_name: string; code_generation: number }[]
        | null,
    ),
  })) as AdminTagRow[];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory"
        title="Tags"
        body="Every physical tag has an internal ID, a random public token and a one-time activation code hash."
        actions={
          <Link href="/api/admin/tags/export" className={buttonClass("secondary", "sm")} prefetch={false}>
            <Download size={14} aria-hidden />
            Export CSV
          </Link>
        }
      />

      <SectionCard
        title="Generate a production batch"
        description="Creates unassigned tags with unique public links and one-time activation codes."
      >
        <GenerateTags />
      </SectionCard>

      <SectionCard
        title="Re-issue codes for a batch"
        description="Recovery for a batch whose CSV was lost. All unclaimed tags in the batch get new codes in one transaction, or nothing changes; the CSV downloads once and codes already printed for them stop working. If the download never arrives, run it again — a new set is generated, because codes are never stored. The generation shown beside the batch id must be current: a second re-issue prepared against an older generation is refused instead of silently replacing codes another request already returned. Expired codes cannot be revived."
      >
        <form method="post" action="/api/admin/tags/reissue" className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label="Batch ID"
              name="batchId"
              placeholder="00000000-0000-0000-0000-000000000000"
              hint="The batch this tag belongs to, shown as Batch on the tag rows"
              required
              maxLength={36}
            />
          </div>
          <div className="sm:w-32">
            <Input
              label="Generation"
              name="expectedGeneration"
              type="number"
              min={0}
              step={1}
              defaultValue={0}
              hint="Shown beside the batch id"
              required
            />
          </div>
          <SubmitButton variant="secondary" size="sm" pendingLabel="Re-issuing…">
            Re-issue and download CSV
          </SubmitButton>
        </form>
        <label className="flex items-start gap-2 text-[12px] leading-relaxed text-muted">
          <input type="checkbox" required className="mt-0.5" />
          <span>
            I understand every unclaimed tag in this batch gets a new code, codes already printed stop working,
            and the replacement CSV is shown only once.
          </span>
        </label>
      </SectionCard>

      <SectionCard
        title="Assign a tag manually"
        description="Support tool for a customer who cannot use their activation code. This skips the code, so verify the customer first."
      >
        <form action={adminAssignTagAction} className="grid gap-4 sm:grid-cols-3">
          <Input label="Tag token" name="token" placeholder="K7mPq2Xr9TaB" required maxLength={64} />
          <Input
            label="Customer user ID"
            name="userId"
            placeholder="00000000-0000-0000-0000-000000000000"
            required
            hint="Supabase → Authentication → Users"
          />
          <Input label="Luggage name" name="luggageName" defaultValue="My luggage" required maxLength={80} />
          <div className="sm:col-span-3">
            <SubmitButton variant="secondary" size="sm" pendingLabel="Assigning…">
              Assign tag to customer
            </SubmitButton>
          </div>
        </form>
      </SectionCard>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[14px] font-semibold">Tag records</h2>
            <p className="mt-0.5 text-[11px] text-muted">
              {search ? `${tags.length} result${tags.length === 1 ? "" : "s"} for “${search}”` : `Latest ${tags.length} tags`}
            </p>
          </div>

          <form action="/admin/tags" method="get" className="flex items-center gap-2">
            <label htmlFor="tag-search" className="sr-only">
              Search by token or internal ID
            </label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <input
                id="tag-search"
                name="q"
                defaultValue={search}
                placeholder="Token or internal ID"
                className="field h-9 w-full pl-9 text-[13px] sm:w-64"
              />
            </div>
            <button type="submit" className={buttonClass("secondary", "sm")}>
              Search
            </button>
            {search ? (
              <Link href="/admin/tags" className="text-[12px] font-medium text-muted hover:text-ink">
                Clear
              </Link>
            ) : null}
          </form>
        </div>

        {error ? (
          <p className="px-5 py-4 text-sm text-danger">Tag records could not be loaded: {error.message}</p>
        ) : null}

        {tags.length === 0 && !error ? (
          <div className="px-5 py-12 text-center">
            <Plus size={20} className="mx-auto text-muted" aria-hidden />
            <p className="mt-2 text-sm font-medium">
              {search ? "No tags match that search." : "No tags yet."}
            </p>
            <p className="mt-1 text-xs text-muted">
              {search ? "Search by the 14-character token or the internal UUID." : "Generate your first batch above."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-canvas/60 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <th className="px-5 py-3">Public token</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Batch</th>
                  <th className="px-3 py-3">Owner</th>
                  <th className="px-3 py-3">Created</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {tags.map((tag) => (
                  <tr key={tag.id} className="text-[12.5px]">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/b/${tag.token}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[12px] text-ink hover:text-accent"
                      >
                        {tag.token}
                        <ExternalLink size={10} aria-hidden />
                      </Link>
                      <p className="mt-0.5 font-mono text-[10px] text-muted">{tag.id}</p>
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge status={tag.status as TagStatus} />
                    </td>
                    <td className="px-3 py-3.5 text-muted">
                      {tag.production_batches?.batch_name ?? "—"}
                      {tag.production_batches ? (
                        <p className="mt-0.5 font-mono text-[10px] text-muted">
                          {tag.production_batches.id} · generation {tag.production_batches.code_generation}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3.5 text-muted">{tag.profiles?.full_name ?? "Unassigned"}</td>
                    <td className="px-3 py-3.5 text-muted">{formatDate(tag.created_at)}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        {tag.production_batches &&
                        (tag.status === "unassigned" || tag.status === "pending_activation") ? (
                          <ReissueBatchButton
                            batchId={tag.production_batches.id}
                            batchName={tag.production_batches.batch_name}
                            codeGeneration={tag.production_batches.code_generation}
                            className="rounded-md border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-body hover:bg-canvas"
                          />
                        ) : null}
                        {tag.status === "active" ? (
                          <ConfirmActionButton
                            action={adminSetTagStatusAction}
                            fields={{ tagId: tag.id, nextStatus: "inactive" }}
                            label="Deactivate"
                            confirmText={`Deactivate tag ${tag.token}? Its public page will be hidden.`}
                            className="rounded-md border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-body hover:bg-canvas"
                          />
                        ) : null}
                        {tag.status !== "revoked" ? (
                          <ConfirmActionButton
                            action={adminSetTagStatusAction}
                            fields={{ tagId: tag.id, nextStatus: "revoked" }}
                            label="Revoke"
                            confirmText={`Revoke tag ${tag.token} permanently?`}
                            className="rounded-md border border-danger/25 bg-danger-soft px-2.5 py-1 text-[11px] font-medium text-danger hover:bg-danger/10"
                          />
                        ) : (
                          <span className="text-[11px] text-muted">Revoked</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-[13.5px] font-semibold">Preparing tags for the NFC writer</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          Each tag&apos;s public URL is <code className="text-ink">{env.siteUrl}/b/&lt;token&gt;</code>. A local Python
          writer can list unassigned tags and record write results through the production API using the
          PRODUCTION_API_KEY header. The browser never controls the USB writer.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-ink px-3.5 py-3 text-[11px] leading-relaxed text-white/80">
{`curl -H "x-api-key: $PRODUCTION_API_KEY" \\
  "${env.siteUrl}/api/production/tags?batch=<batch-id>"

curl -X POST "${env.siteUrl}/api/production/tags" \\
  -H "x-api-key: $PRODUCTION_API_KEY" -H "Content-Type: application/json" \\
  -d '{"token":"<token>","nfc_uid":"04:A2:...","status":"verified"}'`}
        </pre>
      </div>
    </div>
  );
}
