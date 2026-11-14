import Link from "next/link";
import { Logo } from "@/components/logo";
import { t } from "@/lib/i18n";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="shell py-12">
        <div className="flex flex-col gap-10 sm:flex-row sm:justify-between">
          <div className="max-w-xs">
            <Logo />
            <p className="mt-4 text-[13px] leading-relaxed text-muted">
              NFC luggage identification for people who would rather be found than replaced.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 text-[13px] sm:grid-cols-3 sm:gap-16">
            <div>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                {t.footer.product}
              </p>
              <ul className="space-y-2.5">
                <li><Link className="text-body hover:text-ink" href="/#how-it-works">{t.nav.how}</Link></li>
                <li><Link className="text-body hover:text-ink" href="/#features">{t.nav.features}</Link></li>
                <li><Link className="text-body hover:text-ink" href="/#faq">{t.nav.faq}</Link></li>
              </ul>
            </div>
            <div>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                {t.footer.account}
              </p>
              <ul className="space-y-2.5">
                <li><Link className="text-body hover:text-ink" href="/login">{t.nav.login}</Link></li>
                <li><Link className="text-body hover:text-ink" href="/register">{t.nav.start}</Link></li>
                <li><Link className="text-body hover:text-ink" href="/dashboard">{t.nav.dashboard}</Link></li>
              </ul>
            </div>
            <div>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                {t.footer.legal}
              </p>
              <ul className="space-y-2.5">
                <li><Link className="text-body hover:text-ink" href="/terms">{t.footer.terms}</Link></li>
                <li><Link className="text-body hover:text-ink" href="/privacy">{t.footer.privacy}</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} BAG ID. {t.footer.rights}</p>
          <p className="max-w-xl leading-relaxed">{t.footer.disclaimer}</p>
        </div>
      </div>
    </footer>
  );
}
