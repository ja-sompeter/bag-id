import Link from "next/link";
import { ArrowLeft, Tag } from "lucide-react";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="shell flex h-16 items-center">
        <Logo />
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-md text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-line bg-surface text-muted">
            <Tag size={22} aria-hidden />
          </div>
          <p className="eyebrow mt-6">404</p>
          <h1 className="mt-2 text-3xl font-semibold">This page does not exist.</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            The address may be mistyped, or the tag may have been removed. Scan the NFC tag again, or start from the
            BAG ID homepage.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
            <Link href="/" className={buttonClass("primary", "md")}>
              <ArrowLeft size={16} aria-hidden /> Back to BAG ID
            </Link>
            <Link href="/dashboard" className={buttonClass("secondary", "md")}>
              Go to dashboard
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
