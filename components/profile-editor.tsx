"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { ExternalLink, Eye, Lock, Power, ShieldAlert, TriangleAlert } from "lucide-react";
import { Alert, Input, SectionCard, Select, StatusBadge, Textarea, buttonClass } from "@/components/ui";
import { Toggle } from "@/components/toggle";
import { SubmitButton } from "@/components/submit-button";
import { setTagStatusAction, updateLuggageAction } from "@/app/actions/tags";
import { LUGGAGE_TYPES, LUGGAGE_TYPE_LABEL, type LuggageEditorData, type PrivacySettings, type TagStatus } from "@/lib/types";

type ProfileData = {
  full_name: string;
  contact_email: string | null;
  phone: string | null;
  alt_contact: string | null;
};

const privacyDefaults: PrivacySettings = {
  show_owner_name: true,
  show_avatar: true,
  show_email: false,
  show_phone: false,
  show_alt_contact: false,
  show_luggage_details: true,
  show_travel_details: true,
  show_airline: true,
  show_flight_number: true,
  show_travel_dates: true,
  allow_contact_form: true,
  auto_hide_expired_travel: true,
};

export function ProfileEditor({
  profile,
  luggage,
  tag,
  email,
}: {
  profile: ProfileData;
  luggage: LuggageEditorData;
  tag: { id: string; token: string; status: TagStatus };
  email: string;
}) {
  const [state, formAction] = useActionState(updateLuggageAction, null);
  const [dirty, setDirty] = useState(false);
  const privacy = { ...privacyDefaults, ...(luggage.privacy_settings ?? {}) };
  const lost = luggage.is_lost || tag.status === "lost";

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (state?.success) setDirty(false);
  }, [state]);

  return (
    <form action={formAction} onChange={() => setDirty(true)} className="space-y-4">
      <input type="hidden" name="tagId" value={tag.id} />
      <input type="hidden" name="profileId" value={luggage.id} />

      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state?.success ? <Alert tone="success">{state.success}</Alert> : null}

      <SectionCard
        title="Personal information"
        description="Shown on the public profile only if you allow it below."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Full name"
            name="fullName"
            defaultValue={profile.full_name}
            autoComplete="name"
            required
            error={state?.fieldErrors?.fullName}
          />
          <div>
            <span className="label">Email address</span>
            <p className="field flex items-center justify-between gap-2 bg-canvas">
              <span className="truncate">{email}</span>
              <Lock size={13} className="shrink-0 text-muted" aria-hidden />
            </p>
            <p className="hint">Your account email. It stays private unless you enable it below.</p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Contact information"
        description="Email and phone are private by default. Finders reach you through the contact form."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Public contact email"
            name="contactEmail"
            type="email"
            inputMode="email"
            defaultValue={profile.contact_email ?? ""}
            placeholder={email}
            optional
            hint={`Defaults to ${email}. Shown only if you enable email below.`}
            error={state?.fieldErrors?.contactEmail}
          />
          <Input
            label="Phone number"
            name="phone"
            type="tel"
            defaultValue={profile.phone ?? ""}
            placeholder="+421 900 000 000"
            autoComplete="tel"
            optional
            error={state?.fieldErrors?.phone}
          />
          <Input
            label="Alternative contact"
            name="altContact"
            defaultValue={profile.alt_contact ?? ""}
            placeholder="WhatsApp, Telegram, hotel address…"
            optional
            hint="Free text. Only shown if you allow it."
            error={state?.fieldErrors?.altContact}
          />
        </div>
      </SectionCard>

      <SectionCard title="Luggage details" description="What a finder sees when they scan your tag.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Luggage name"
            name="luggageName"
            defaultValue={luggage.luggage_name}
            required
            error={state?.fieldErrors?.luggageName}
          />
          <Select label="Luggage type" name="luggageType" defaultValue={luggage.luggage_type}>
            {LUGGAGE_TYPES.map((type) => (
              <option key={type} value={type}>
                {LUGGAGE_TYPE_LABEL[type]}
              </option>
            ))}
          </Select>
          <Input label="Brand" name="brand" defaultValue={luggage.brand ?? ""} optional />
          <Input label="Colour" name="colour" defaultValue={luggage.colour ?? ""} optional />
          <Input label="Size" name="size" defaultValue={luggage.size ?? ""} optional placeholder="Medium, 68 cm" />
        </div>
        <Textarea
          label="Description"
          name="description"
          defaultValue={luggage.description ?? ""}
          rows={3}
          optional
          placeholder="Hard-shell suitcase with four wheels and a red ribbon on the handle."
          error={state?.fieldErrors?.description}
        />
        <Textarea
          label="Distinguishing features"
          name="distinguishingFeatures"
          defaultValue={luggage.distinguishing_features ?? ""}
          rows={2}
          optional
          hint="Stickers, straps, tags, damage, anything unique."
          error={state?.fieldErrors?.distinguishingFeatures}
        />
      </SectionCard>

      <SectionCard
        title="Travel information"
        description="All optional. Never add booking references, passport numbers or home addresses."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Departure city / airport" name="departureCity" defaultValue={luggage.departure_city ?? ""} optional />
          <Input label="Departure country" name="departureCountry" defaultValue={luggage.departure_country ?? ""} optional />
          <Input label="Destination city / airport" name="destinationCity" defaultValue={luggage.destination_city ?? ""} optional />
          <Input label="Destination country" name="destinationCountry" defaultValue={luggage.destination_country ?? ""} optional />
          <Input label="Airline" name="airline" defaultValue={luggage.airline ?? ""} optional />
          <Input label="Flight number" name="flightNumber" defaultValue={luggage.flight_number ?? ""} optional />
          <Input
            label="Departure date"
            name="departureDate"
            type="date"
            defaultValue={luggage.departure_date ?? ""}
            optional
            error={state?.fieldErrors?.departureDate}
          />
          <Input
            label="Return date"
            name="returnDate"
            type="date"
            defaultValue={luggage.return_date ?? ""}
            optional
            error={state?.fieldErrors?.returnDate}
          />
        </div>
        <Textarea
          label="Additional travel notes"
          name="travelNotes"
          defaultValue={luggage.travel_notes ?? ""}
          rows={2}
          optional
          error={state?.fieldErrors?.travelNotes}
        />
      </SectionCard>

      <SectionCard
        title="Privacy settings"
        description="Choose exactly what the public profile may show. You can change this at any time."
      >
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            <Eye size={12} aria-hidden /> Owner and contact
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Toggle name="showOwnerName" label="Show my name" defaultChecked={privacy.show_owner_name} />
            <Toggle name="showAvatar" label="Show my photo" defaultChecked={privacy.show_avatar} />
            <Toggle name="showEmail" label="Show my email" description="Private by default" defaultChecked={privacy.show_email} />
            <Toggle name="showPhone" label="Show my phone" description="Private by default" defaultChecked={privacy.show_phone} />
            <Toggle name="showAltContact" label="Show alternative contact" defaultChecked={privacy.show_alt_contact} />
            <Toggle
              name="allowContactForm"
              label="Allow the contact form"
              description="Finders message you without seeing your details"
              defaultChecked={privacy.allow_contact_form}
            />
          </div>
        </div>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            <Eye size={12} aria-hidden /> Luggage and travel
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Toggle name="showLuggageDetails" label="Show luggage details" defaultChecked={privacy.show_luggage_details} />
            <Toggle name="showTravelDetails" label="Show travel details" defaultChecked={privacy.show_travel_details} />
            <Toggle name="showAirline" label="Show airline" defaultChecked={privacy.show_airline} />
            <Toggle name="showFlightNumber" label="Show flight number" defaultChecked={privacy.show_flight_number} />
            <Toggle name="showTravelDates" label="Show travel dates" defaultChecked={privacy.show_travel_dates} />
            <Toggle
              name="autoHideExpiredTravel"
              label="Hide expired travel"
              description="Travel information disappears after the return date"
              defaultChecked={privacy.auto_hide_expired_travel}
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Profile status"
        description="Control lost mode and whether this tag is available to finders."
        footer={
          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
            <ShieldAlert size={13} className="mt-0.5 shrink-0" aria-hidden />
            Revoking is permanent. The tag will always show an inactive page, even if it is lost and found again.
          </p>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-field border border-line bg-canvas/60 px-3.5 py-3">
          <div>
            <p className="text-[12px] font-medium text-ink">Current public status</p>
            <p className="mt-0.5 text-[11px] text-muted">
              {tag.status === "revoked"
                ? "This tag has been revoked."
                : tag.status === "inactive"
                  ? "Hidden from finders until reactivated."
                  : "Visible to anyone who scans the tag."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={lost ? "lost" : tag.status} />
            <Link
              href={`/b/${tag.token}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
            >
              Preview <ExternalLink size={11} aria-hidden />
            </Link>
          </div>
        </div>

        <Toggle
          name="isLost"
          label="Lost mode"
          description="Shows a lost notice on the public profile and highlights the contact button."
          defaultChecked={lost}
        />
        <Textarea
          label="Lost message"
          name="lostMessage"
          defaultValue={luggage.lost_message ?? ""}
          rows={2}
          optional
          placeholder="Please contact me if you find this bag. It contains medication."
          hint="Shown only while lost mode is on."
          error={state?.fieldErrors?.lostMessage}
        />

        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          {tag.status !== "revoked" ? (
            <>
              {tag.status === "active" ? (
                <button
                  type="submit"
                  formAction={setTagStatusAction}
                  formNoValidate
                  name="nextStatus"
                  value="inactive"
                  className={buttonClass("secondary", "sm")}
                  onClick={(event) => {
                    if (!window.confirm("Deactivate this tag? Its public profile will be hidden until you reactivate it.")) {
                      event.preventDefault();
                    }
                  }}
                >
                  <Power size={13} aria-hidden />
                  Deactivate tag
                </button>
              ) : (
                <button
                  type="submit"
                  formAction={setTagStatusAction}
                  formNoValidate
                  name="nextStatus"
                  value="active"
                  className={buttonClass("secondary", "sm")}
                >
                  <Power size={13} aria-hidden />
                  Reactivate tag
                </button>
              )}

              <button
                type="submit"
                formAction={setTagStatusAction}
                formNoValidate
                name="nextStatus"
                value="revoked"
                className={buttonClass("danger", "sm")}
                onClick={(event) => {
                  if (
                    !window.confirm(
                      "Revoke this tag permanently? The printed link will never show your profile again. This cannot be undone.",
                    )
                  ) {
                    event.preventDefault();
                  }
                }}
              >
                <TriangleAlert size={13} aria-hidden />
                Revoke tag
              </button>
            </>
          ) : (
            <p className="text-[12px] text-muted">
              This tag is revoked. Contact BAG ID support if you believe this is a mistake.
            </p>
          )}
        </div>
      </SectionCard>

      <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface/95 p-3 shadow-lift backdrop-blur">
        <p className="text-[11.5px] text-muted">
          {dirty ? "You have unsaved changes." : "Your public profile updates immediately after saving."}
        </p>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className={buttonClass("ghost", "md")}
            onClick={(event) => {
              if (dirty && !window.confirm("Discard your unsaved changes?")) event.preventDefault();
            }}
          >
            Cancel
          </Link>
          <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
        </div>
      </div>
    </form>
  );
}
