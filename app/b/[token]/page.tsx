import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Clock,
  Luggage,
  Mail,
  MapPin,
  MessageSquare,
  Nfc,
  Phone,
  Plane,
  ShieldCheck,
  Tag,
  UserRound,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { ContactForm } from "@/components/contact-form";
import { buttonClass } from "@/components/ui";
import { loadPublicProfile } from "@/lib/public-profile";
import { formatDate } from "@/lib/format";
import { hasTravel, LUGGAGE_TYPE_LABEL, type PublicProfile } from "@/lib/types";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { token } = await params;
  const profile = await loadPublicProfile(token);
  if (!profile) {
    return { title: "Luggage profile not found", robots: { index: false, follow: false } };
  }
  return {
    title: profile.luggage?.name ? `${profile.luggage.name} — BAG ID` : "BAG ID luggage profile",
    description:
      "Found this luggage? Contact its owner securely through BAG ID. No app needed, no private contact details published.",
    robots: { index: false, follow: false },
    openGraph: { title: "Found this luggage?", description: "Contact its owner through BAG ID." },
  };
}

function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-2xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-success/20 bg-success-soft px-2.5 py-1 text-[10px] font-semibold text-success">
            <Nfc size={11} aria-hidden />
            NFC tag
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-14 pt-5 sm:px-6 sm:pt-7">{children}</main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 px-4 py-6 text-[11px] leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Protected by BAG ID · NFC luggage identification</p>
          <Link href="/" className="font-medium text-accent hover:underline">
            What is BAG ID?
          </Link>
        </div>
      </footer>
    </div>
  );
}

function InactiveTag({ status }: { status: PublicProfile["status"] }) {
  const unassigned = status === "unassigned" || status === "pending_activation";

  return (
    <PublicShell>
      <div className="card px-6 py-10 text-center sm:px-10">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-line bg-canvas text-muted">
          {unassigned ? <Tag size={22} aria-hidden /> : <CircleAlert size={22} aria-hidden />}
        </div>
        <h1 className="mt-5 text-[22px] font-semibold">
          {unassigned ? t.publicProfile.unassignedTitle : t.publicProfile.inactiveTitle}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-[13.5px] leading-relaxed text-muted">
          {unassigned ? t.publicProfile.unassignedBody : t.publicProfile.inactiveBody}
        </p>

        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          {unassigned ? (
            <Link href="/register" className={buttonClass("primary", "md")}>
              Activate your tag
              <ArrowRight size={16} aria-hidden />
            </Link>
          ) : null}
          <Link href="/" className={buttonClass(unassigned ? "secondary" : "primary", "md")}>
            About BAG ID
          </Link>
        </div>
      </div>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-muted">
        For privacy, a deactivated tag never shows the owner&apos;s information.
      </p>
    </PublicShell>
  );
}

export default async function PublicLuggagePage({ params }: PageProps) {
  const { token } = await params;
  const profile = await loadPublicProfile(token);

  if (!profile) notFound();
  if (profile.status !== "active" && profile.status !== "lost") return <InactiveTag status={profile.status} />;

  const owner = profile.owner;
  const luggage = profile.luggage;
  if (!luggage?.name) notFound();

  const isLost = Boolean(profile.lost);
  const travel = profile.travel;
  const showTravel = hasTravel(travel);
  const publicEmail = owner?.email;
  const publicPhone = owner?.phone;
  const publicAlt = owner?.alt_contact;
  const hasDirectContact = Boolean(publicEmail || publicPhone || publicAlt);
  const allowForm = profile.allow_contact_form !== false;
  const name = owner?.display_name;

  const specs = [
    luggage.brand,
    luggage.colour,
    luggage.size,
    luggage.type ? LUGGAGE_TYPE_LABEL[luggage.type] : null,
  ].filter(Boolean) as string[];

  return (
    <PublicShell>
      {isLost ? (
        <div className="mb-4 rounded-card border border-danger/25 bg-danger-soft px-4 py-4 sm:px-5">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/70 text-danger">
              <CircleAlert size={17} aria-hidden />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-danger">
                {t.publicProfile.lostLabel}
              </p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-danger">{profile.lost_message || t.publicProfile.lostBody}</p>
            </div>
          </div>
        </div>
      ) : null}

      <article className="card overflow-hidden">
        <div className="relative aspect-[16/10] w-full bg-gradient-to-br from-[#F1EFEA] to-[#E5E1D8]">
          {luggage.image_url ? (
            <Image
              src={luggage.image_url}
              alt={luggage.name}
              fill
              sizes="(max-width: 768px) 100vw, 672px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <div className="relative grid h-32 w-24 place-items-center rounded-[18px] border border-[#CFC9BE] bg-[#DDD8CD] shadow-inner">
                <div className="absolute left-1/2 top-2.5 w-16 -translate-x-1/2 rounded-md border border-line bg-white px-2 py-1 text-center">
                  <span className="block text-[6px] font-semibold tracking-[0.18em] text-ink">BAG ID</span>
                </div>
                <Luggage size={34} className="mt-4 text-[#A39C8E]" strokeWidth={1.4} aria-hidden />
              </div>
            </div>
          )}

          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-ink backdrop-blur">
            <ShieldCheck size={11} className="text-accent" aria-hidden />
            Owner-managed profile
          </span>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-accent-soft text-[10px] font-semibold text-accent">
              {owner?.avatar_url ? (
                <Image
                  src={owner.avatar_url}
                  alt={name ?? "Luggage owner"}
                  width={36}
                  height={36}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound size={15} aria-hidden />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{t.publicProfile.owner}</p>
              <p className="truncate text-[13px] font-medium text-ink">{name || "BAG ID customer"}</p>
            </div>
          </div>

          <h1 className="mt-4 text-[26px] font-semibold leading-tight sm:text-[30px]">{luggage.name}</h1>

          {specs.length > 0 ? (
            <ul className="mt-2.5 flex flex-wrap gap-1.5">
              {specs.map((spec) => (
                <li
                  key={spec}
                  className="rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-medium text-body"
                >
                  {spec}
                </li>
              ))}
            </ul>
          ) : null}

          {luggage.description ? (
            <p className="mt-4 text-[13.5px] leading-relaxed text-body">{luggage.description}</p>
          ) : null}

          {luggage.distinguishing_features ? (
            <div className="mt-4 rounded-field border border-line bg-canvas px-3.5 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                {t.publicProfile.identifying}
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-body">{luggage.distinguishing_features}</p>
            </div>
          ) : null}

          <a href="#contact" className={buttonClass("primary", "lg", "mt-5 w-full")}>
            <MessageSquare size={16} aria-hidden />
            {isLost ? `${t.publicProfile.contactCta} — this bag is missing` : t.publicProfile.contactCta}
            <ArrowRight size={15} aria-hidden />
          </a>
          <p className="mt-2 text-center text-[11px] text-muted">{t.publicProfile.foundNote}</p>
        </div>
      </article>

      {showTravel && travel ? (
        <section className="card mt-4 overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h2 className="text-[13px] font-semibold">{t.publicProfile.travel}</h2>
            <Plane size={15} className="text-muted" aria-hidden />
          </div>

          <div className="px-5 py-4">
            {travel.departure_city || travel.destination_city ? (
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">From</p>
                  <p className="mt-0.5 truncate text-[15px] font-semibold text-ink">
                    {travel.departure_city || "—"}
                  </p>
                  {travel.departure_country ? (
                    <p className="text-[11px] text-muted">{travel.departure_country}</p>
                  ) : null}
                </div>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-muted">
                  <ArrowRight size={13} aria-hidden />
                </span>
                <div className="min-w-0 flex-1 text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">To</p>
                  <p className="mt-0.5 truncate text-[15px] font-semibold text-ink">
                    {travel.destination_city || "—"}
                  </p>
                  {travel.destination_country ? (
                    <p className="text-[11px] text-muted">{travel.destination_country}</p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {travel.airline || travel.flight_number ? (
              <div className="mt-4 flex items-center gap-2 border-t border-line pt-3.5 text-[12.5px] text-body">
                <Plane size={13} className="text-muted" aria-hidden />
                <span>
                  {[travel.airline, travel.flight_number].filter(Boolean).join(" · ")}
                </span>
              </div>
            ) : null}

            {travel.departure_date || travel.return_date ? (
              <div className="mt-2 flex items-center gap-2 text-[12.5px] text-body">
                <Clock size={13} className="text-muted" aria-hidden />
                <span>
                  {formatDate(travel.departure_date)}
                  {travel.return_date ? ` → ${formatDate(travel.return_date)}` : ""}
                </span>
              </div>
            ) : null}

            {travel.notes ? <p className="mt-3 text-[12px] leading-relaxed text-muted">{travel.notes}</p> : null}
          </div>
        </section>
      ) : null}

      <section id="contact" className="card mt-4 scroll-mt-4 overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-[15px] font-semibold">{t.publicProfile.messageTitle}</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">{t.publicProfile.messageBody}</p>
        </div>

        <div className="space-y-5 px-5 py-5">
          {hasDirectContact ? (
            <div className="space-y-2">
              {publicEmail ? (
                <a
                  href={`mailto:${publicEmail}`}
                  className="flex items-center gap-2.5 rounded-field border border-line bg-canvas px-3.5 py-2.5 text-[13px] text-body transition hover:border-line-strong"
                >
                  <Mail size={14} className="text-muted" aria-hidden />
                  <span className="truncate">{publicEmail}</span>
                </a>
              ) : null}
              {publicPhone ? (
                <a
                  href={`tel:${publicPhone.replace(/\s/g, "")}`}
                  className="flex items-center gap-2.5 rounded-field border border-line bg-canvas px-3.5 py-2.5 text-[13px] text-body transition hover:border-line-strong"
                >
                  <Phone size={14} className="text-muted" aria-hidden />
                  {publicPhone}
                </a>
              ) : null}
              {publicAlt ? (
                <p className="flex items-center gap-2.5 rounded-field border border-line bg-canvas px-3.5 py-2.5 text-[13px] text-body">
                  <MapPin size={14} className="text-muted" aria-hidden />
                  {publicAlt}
                </p>
              ) : null}
            </div>
          ) : null}

          {allowForm ? (
            <ContactForm token={token} />
          ) : (
            <div className="rounded-field border border-line bg-canvas px-4 py-5 text-center">
              <p className="text-[13px] font-medium text-ink">The contact form is turned off</p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                {hasDirectContact
                  ? "Use the contact details above to reach the owner."
                  : "The owner has not published contact details for this luggage. Please hand it to the nearest lost-and-found desk."}
              </p>
            </div>
          )}
        </div>
      </section>

      <div className="mt-6 flex items-start gap-2.5 rounded-card border border-line bg-surface px-4 py-3.5 text-[11px] leading-relaxed text-muted">
        <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-success" aria-hidden />
        <p>
          You are helping a bag get home. The owner sees your message in their private BAG ID inbox; your email is only
          used so they can reply.
        </p>
      </div>

      <p className="mt-4 text-center text-[10px] leading-relaxed text-muted">
        BAG ID is an NFC identification tag, not a GPS tracker, and does not provide location tracking.
      </p>
    </PublicShell>
  );
}
