import Link from "next/link";
import { Menu } from "lucide-react";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui";
import { t } from "@/lib/i18n";

const links = [
  { href: "/#how-it-works", label: t.nav.how },
  { href: "/#features", label: t.nav.features },
  { href: "/#faq", label: t.nav.faq },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/85 backdrop-blur-md">
      <div className="shell flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="text-[13.5px] text-body transition-colors hover:text-ink">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link href="/login" className={buttonClass("ghost", "sm")}>
            {t.nav.login}
          </Link>
          <Link href="/register" className={buttonClass("primary", "sm")}>
            {t.nav.start}
          </Link>
        </div>

        <details className="group relative md:hidden">
          <summary
            className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-lg border border-line bg-surface text-ink [&::-webkit-details-marker]:hidden"
            aria-label="Open menu"
          >
            <Menu size={18} aria-hidden />
          </summary>
          <div className="absolute right-0 top-12 w-60 rounded-card border border-line bg-surface p-2 shadow-lift">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="block rounded-lg px-3 py-2.5 text-sm text-body hover:bg-canvas"
              >
                {link.label}
              </Link>
            ))}
            <div className="my-2 h-px bg-line" />
            <Link href="/login" className="block rounded-lg px-3 py-2.5 text-sm text-body hover:bg-canvas">
              {t.nav.login}
            </Link>
            <Link href="/register" className={buttonClass("primary", "md", "mt-1 w-full")}>
              {t.nav.start}
            </Link>
          </div>
        </details>
      </div>
    </header>
  );
}
