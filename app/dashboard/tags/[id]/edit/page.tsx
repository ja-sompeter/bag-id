import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Alert, PageHeader, StatusBadge, buttonClass } from "@/components/ui";
import { ProfileEditor } from "@/components/profile-editor";
import { LuggageImageUploader } from "@/components/image-upload";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { one } from "@/lib/relations";
import type { LuggageType, PrivacySettings, TagStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Edit luggage profile", robots: { index: false, follow: false } };

type LuggageRecord = {
  id: string;
  luggage_name: string;
  luggage_type: LuggageType;
  brand: string | null;
  colour: string | null;
  size: string | null;
  description: string | null;
  distinguishing_features: string | null;
  image_url: string | null;
  is_lost: boolean;
  lost_message: string | null;
  departure_city: string | null;
  departure_country: string | null;
  destination_city: string | null;
  destination_country: string | null;
  airline: string | null;
  flight_number: string | null;
  departure_date: string | null;
  return_date: string | null;
  travel_notes: string | null;
  privacy_settings: PrivacySettings | PrivacySettings[] | null;
};

type TagRecord = {
  id: string;
  token: string;
  status: TagStatus;
  luggage_profiles: LuggageRecord | LuggageRecord[] | null;
};

export default async function EditTagPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ activated?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const user = await requireUser(`/dashboard/tags/${id}/edit`);
  const supabase = await createClient();

  const [{ data: tagData }, { data: profile }] = await Promise.all([
    supabase
      .from("tags")
      .select(
        "id, token, status, luggage_profiles(id, luggage_name, luggage_type, brand, colour, size, description, distinguishing_features, image_url, is_lost, lost_message, departure_city, departure_country, destination_city, destination_country, airline, flight_number, departure_date, return_date, travel_notes, privacy_settings(*))",
      )
      .eq("id", id)
      .eq("owner_id", user.id)
      .maybeSingle(),
    supabase.from("profiles").select("full_name, contact_email, phone, alt_contact").eq("id", user.id).maybeSingle(),
  ]);

  const tag = tagData as TagRecord | null;
  const luggage = one(tag?.luggage_profiles);
  if (!tag || !luggage) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={14} aria-hidden />
        Back to dashboard
      </Link>

      <PageHeader
        eyebrow={`Tag · ${tag.token}`}
        title={luggage.luggage_name}
        body="Edit your luggage profile. Everything you publish is visible to anyone who scans this tag."
        actions={
          <>
            <StatusBadge status={luggage.is_lost ? "lost" : tag.status} />
            <Link href={`/b/${tag.token}`} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}>
              <ExternalLink size={14} aria-hidden />
              Public profile
            </Link>
          </>
        }
      />

      {query.activated === "1" ? (
        <Alert tone="success" title="Tag activated">
          Your tag now points to this profile. Add the details a finder would need, then save.
        </Alert>
      ) : null}

      <LuggageImageUploader profileId={luggage.id} tagId={tag.id} imageUrl={luggage.image_url} />

      <ProfileEditor
        profile={{
          full_name: profile?.full_name ?? "",
          contact_email: profile?.contact_email ?? null,
          phone: profile?.phone ?? null,
          alt_contact: profile?.alt_contact ?? null,
        }}
        luggage={{
          id: luggage.id,
          tag_id: tag.id,
          luggage_name: luggage.luggage_name,
          luggage_type: luggage.luggage_type,
          brand: luggage.brand,
          colour: luggage.colour,
          size: luggage.size,
          description: luggage.description,
          distinguishing_features: luggage.distinguishing_features,
          image_url: luggage.image_url,
          is_lost: luggage.is_lost,
          lost_message: luggage.lost_message,
          departure_city: luggage.departure_city,
          departure_country: luggage.departure_country,
          destination_city: luggage.destination_city,
          destination_country: luggage.destination_country,
          airline: luggage.airline,
          flight_number: luggage.flight_number,
          departure_date: luggage.departure_date,
          return_date: luggage.return_date,
          travel_notes: luggage.travel_notes,
          privacy_settings: one(luggage.privacy_settings),
        }}
        tag={{ id: tag.id, token: tag.token, status: tag.status }}
        email={user.email ?? ""}
      />
    </div>
  );
}
