import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/logo";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="shell flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo href="/admin" />
            <span className="rounded-full border border-line bg-ink px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
              Admin
            </span>
          </div>

          <nav className="flex items-center gap-1 text-[13px]">
            <Link href="/admin" className="rounded-lg px-3 py-2 text-body hover:bg-ink/[0.04] hover:text-ink">
              Overview
            </Link>
            <Link href="/admin/tags" className="rounded-lg px-3 py-2 text-body hover:bg-ink/[0.04] hover:text-ink">
              Tags
            </Link>
            <Link
              href="/dashboard"
              className="ml-1 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-muted hover:text-ink"
            >
              <ArrowLeft size={13} aria-hidden />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="shell py-7 sm:py-10">{children}</main>
    </div>
  );
}
