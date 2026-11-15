import Link from "next/link";
import { ArrowLeft, Database } from "lucide-react";
import { Logo } from "@/components/logo";
import { isSupabaseConfigured } from "@/lib/env";

// Auth pages read the session (reset-password) and query-string errors (login).
export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const configured = isSupabaseConfigured();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="shell flex h-16 items-center justify-between">
        <Logo />
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft size={14} aria-hidden />
          Back to site
        </Link>
      </header>

      {!configured ? (
        <div className="border-y border-warn/20 bg-warn-soft">
          <div className="mx-auto flex max-w-3xl items-start gap-2.5 px-5 py-3 text-[12px] leading-relaxed text-warn">
            <Database size={14} className="mt-0.5 shrink-0" aria-hidden />
            <p>
              Supabase is not configured yet. Add <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
              <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> to{" "}
              <code>.env.local</code>, apply the migrations in <code>supabase/migrations</code>, then restart the app.
              See README.md for the full setup.
            </p>
          </div>
        </div>
      ) : null}

      <main className="flex flex-1 items-center justify-center px-5 py-10">{children}</main>

      <footer className="px-5 pb-8 text-center text-[11px] text-muted">
        BAG ID · NFC luggage identification · Slovakia
      </footer>
    </div>
  );
}
