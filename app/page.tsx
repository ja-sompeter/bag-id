import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Globe2,
  Luggage,
  MailOpen,
  Nfc,
  PencilLine,
  Plus,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Tag,
  UserRoundCheck,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { HeroVisual, FinderPreview } from "@/components/landing-visual";
import { buttonClass } from "@/components/ui";
import { t } from "@/lib/i18n";

const stepIcons = [Tag, UserRoundCheck, ScanLine];
const featureIcons = [Luggage, PencilLine, Nfc, ShieldCheck, Smartphone, Globe2];

export default function HomePage() {
  return (
    <div>
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-line">
          <div
            className="pointer-events-none absolute inset-0 grid-lines opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]"
            aria-hidden
          />
          <div className="shell relative grid gap-14 py-16 sm:py-24 lg:grid-cols-[1.02fr_1fr] lg:items-center lg:gap-12">
            <div className="animate-rise">
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold tracking-wide text-body">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
                {t.hero.eyebrow}
              </span>

              <h1 className="mt-6 text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-[66px]">
                Your luggage.
                <br />
                Always identifiable.
              </h1>

              <p className="mt-6 max-w-lg text-[16.5px] leading-relaxed text-body">{t.hero.body}</p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/register" className={buttonClass("primary", "lg")}>
                  {t.hero.primary}
                  <ArrowRight size={17} aria-hidden />
                </Link>
                <Link href="#how-it-works" className={buttonClass("secondary", "lg")}>
                  {t.hero.secondary}
                </Link>
              </div>

              <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-[13px] text-muted">
                {t.hero.trust.map((item) => (
                  <li key={item} className="inline-flex items-center gap-1.5">
                    <Check size={14} className="text-accent" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="animate-rise lg:pl-4">
              <HeroVisual />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20 border-b border-line bg-surface">
          <div className="shell py-16 sm:py-24">
            <div className="max-w-2xl">
              <p className="eyebrow">{t.steps.eyebrow}</p>
              <h2 className="mt-3 text-3xl font-semibold sm:text-[40px] sm:leading-tight">{t.steps.title}</h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted">{t.steps.body}</p>
            </div>

            <ol className="mt-12 grid gap-5 md:grid-cols-3">
              {t.steps.items.map((step, index) => {
                const Icon = stepIcons[index]!;
                return (
                  <li
                    key={step.title}
                    className="group relative rounded-card border border-line bg-canvas/60 p-6 transition-colors hover:border-line-strong hover:bg-canvas"
                  >
                    <div className="flex items-center justify-between">
                      <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-ink">
                        <Icon size={18} strokeWidth={1.8} aria-hidden />
                      </span>
                      <span className="font-display text-[13px] font-semibold tabular-nums text-muted">
                        0{index + 1}
                      </span>
                    </div>
                    <h3 className="mt-6 text-lg font-semibold">{step.title}</h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{step.body}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 border-b border-line">
          <div className="shell py-16 sm:py-24">
            <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
              <div>
                <p className="eyebrow">{t.features.eyebrow}</p>
                <h2 className="mt-3 text-3xl font-semibold sm:text-[40px] sm:leading-tight">{t.features.title}</h2>
                <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">{t.features.body}</p>
                <div className="mt-8 inline-flex items-center gap-2.5 rounded-full border border-line bg-surface px-3.5 py-2 text-xs text-muted">
                  <BadgeCheck size={15} className="text-accent" aria-hidden />
                  No battery. No charging. No app.
                </div>
              </div>

              <div className="grid gap-x-8 gap-y-9 sm:grid-cols-2">
                {t.features.items.map((feature, index) => {
                  const Icon = featureIcons[index]!;
                  return (
                    <div key={feature.title} className="flex gap-4">
                      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                        <Icon size={17} strokeWidth={1.9} aria-hidden />
                      </span>
                      <div>
                        <h3 className="text-[14.5px] font-semibold">{feature.title}</h3>
                        <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{feature.body}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Finder view */}
        <section className="border-b border-line bg-surface">
          <div className="shell grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20">
            <div>
              <p className="eyebrow">{t.finder.eyebrow}</p>
              <h2 className="mt-3 text-3xl font-semibold sm:text-[38px] sm:leading-tight">{t.finder.title}</h2>
              <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">{t.finder.body}</p>
              <ul className="mt-8 space-y-3">
                {t.finder.points.map((point) => (
                  <li key={point} className="flex items-start gap-3 text-[14px] text-body">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                      <Check size={12} strokeWidth={3} aria-hidden />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
              <p className="mt-8 flex items-center gap-2 text-xs text-muted">
                <MailOpen size={14} aria-hidden />
                Messages land in your private dashboard inbox.
              </p>
            </div>

            <div className="rounded-[26px] border border-line bg-canvas p-8 sm:p-12">
              <FinderPreview />
            </div>
          </div>
        </section>

        {/* Privacy */}
        <section className="border-b border-line">
          <div className="shell py-16 sm:py-24">
            <div className="grid gap-12 lg:grid-cols-2 lg:items-center lg:gap-20">
              <div className="order-2 lg:order-1">
                <div className="card p-5 sm:p-6">
                  <div className="flex items-center justify-between border-b border-line pb-4">
                    <div>
                      <p className="text-[13px] font-semibold text-ink">Public profile visibility</p>
                      <p className="mt-1 text-xs text-muted">Applies to every tag you own</p>
                    </div>
                    <ShieldCheck size={18} className="text-accent" aria-hidden />
                  </div>
                  <div className="divide-y divide-line">
                    {[
                      ["Name", true],
                      ["Luggage photo", true],
                      ["Email address", false],
                      ["Phone number", false],
                      ["Contact form", true],
                      ["Travel details", true],
                    ].map(([label, on]) => (
                      <div key={String(label)} className="flex items-center justify-between py-3.5">
                        <span className="text-[13px] text-body">{label}</span>
                        <span
                          className={`relative inline-flex h-5 w-9 items-center rounded-full ${
                            on ? "bg-accent" : "bg-line-strong"
                          }`}
                          aria-hidden
                        >
                          <span
                            className={`absolute h-4 w-4 rounded-full bg-white shadow-sm transition-all ${
                              on ? "left-[18px]" : "left-0.5"
                            }`}
                          />
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 flex items-center gap-2 text-[11px] text-muted">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
                    Email and phone start private by default.
                  </p>
                </div>
              </div>

              <div className="order-1 lg:order-2">
                <p className="eyebrow">{t.privacy.eyebrow}</p>
                <h2 className="mt-3 text-3xl font-semibold sm:text-[38px] sm:leading-tight">{t.privacy.title}</h2>
                <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">{t.privacy.body}</p>

                <div className="mt-8 space-y-5">
                  {t.privacy.points.map((point) => (
                    <div key={point.title} className="flex gap-4">
                      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line bg-surface text-accent">
                        <Check size={13} strokeWidth={2.5} aria-hidden />
                      </span>
                      <div>
                        <h3 className="text-[14px] font-semibold">{point.title}</h3>
                        <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{point.body}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-b border-line bg-surface">
          <div className="shell grid gap-10 py-16 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <h2 className="text-3xl font-semibold sm:text-[38px]">{t.faq.title}</h2>
              <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-muted">{t.faq.body}</p>
              <div className="mt-6 flex items-center gap-2 rounded-field border border-line bg-canvas px-3.5 py-3 text-xs text-muted">
                <Nfc size={15} className="shrink-0 text-accent" aria-hidden />
                Still unsure? Write to hello@bagid.sk
              </div>
            </div>

            <div>
              {t.faq.items.map((item) => (
                <details key={item.q} className="group border-b border-line py-5 first:border-t">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-left text-[14.5px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <Plus
                      size={17}
                      className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-45"
                      aria-hidden
                    />
                  </summary>
                  <p className="mt-3 max-w-2xl pr-8 text-[13.5px] leading-relaxed text-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-16 sm:py-24">
          <div className="shell">
            <div className="relative overflow-hidden rounded-[26px] bg-ink px-6 py-16 text-center sm:px-12">
              <div className="pointer-events-none absolute inset-0 grid-lines opacity-[0.07]" aria-hidden />
              <div className="relative mx-auto max-w-2xl">
                <h2 className="text-3xl font-semibold text-white sm:text-[40px] sm:leading-tight">{t.cta.title}</h2>
                <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/60">{t.cta.body}</p>
                <Link href="/register" className={buttonClass("white", "lg", "mt-8")}>
                  {t.cta.button}
                  <ArrowRight size={17} aria-hidden />
                </Link>
                <p className="mt-5 text-xs text-white/40">
                  Already have a tag? Activate it from your dashboard.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
