import Link from "next/link";
import { LogOut, Plus } from "lucide-react";
import { Logo } from "@/components/logo";
import { DashboardNav } from "@/components/dashboard-nav";
import { buttonClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "@/app/actions/auth";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/dashboard");
  const supabase = await createClient();

  const [{ data: profile }, { count: unread }] = await Promise.all([
    supabase.from("profiles").select("full_name, is_admin").eq("id", user.id).maybeSingle(),
    supabase
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .is("read_at", null),
  ]);

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="shell flex h-16 items-center justify-between gap-3">
          <Logo href="/dashboard" />

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link href="/dashboard/activate" className={buttonClass("primary", "sm")}>
              <Plus size={15} aria-hidden />
              <span className="hidden sm:inline">Activate a tag</span>
              <span className="sm:hidden">Activate</span>
            </Link>

            <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden />
            <span className="hidden max-w-[160px] truncate text-[12.5px] text-muted sm:block">
              {profile?.full_name || user.email}
            </span>

            <form action={signOutAction}>
              <button
                type="submit"
                className="grid h-9 w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/[0.04] hover:text-ink"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={16} aria-hidden />
              </button>
            </form>
          </div>
        </div>

        <div className="border-t border-line">
          <DashboardNav unread={unread ?? 0} admin={Boolean(profile?.is_admin)} />
        </div>
      </header>

      <main className="shell py-7 sm:py-10">{children}</main>
    </div>
  );
}
