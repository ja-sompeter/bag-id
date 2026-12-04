export type TagStatus =
  | "unassigned"
  | "pending_activation"
  | "active"
  | "inactive"
  | "lost"
  | "revoked";

export type LuggageType = "suitcase" | "backpack" | "travel_bag" | "other";

export const TAG_STATUS_LABEL: Record<TagStatus, string> = {
  unassigned: "Unassigned",
  pending_activation: "Pending activation",
  active: "Active",
  inactive: "Inactive",
  lost: "Lost",
  revoked: "Revoked",
};

export const LUGGAGE_TYPE_LABEL: Record<LuggageType, string> = {
  suitcase: "Suitcase",
  backpack: "Backpack",
  travel_bag: "Travel bag",
  other: "Other",
};

export const LUGGAGE_TYPES = Object.keys(LUGGAGE_TYPE_LABEL) as LuggageType[];

export type PrivacySettings = {
  show_owner_name: boolean;
  show_avatar: boolean;
  show_email: boolean;
  show_phone: boolean;
  show_alt_contact: boolean;
  show_luggage_details: boolean;
  show_travel_details: boolean;
  show_airline: boolean;
  show_flight_number: boolean;
  show_travel_dates: boolean;
  allow_contact_form: boolean;
  auto_hide_expired_travel: boolean;
};

export type PublicProfile = {
  status: TagStatus;
  lost?: boolean;
  lost_message?: string | null;
  owner?: {
    display_name: string | null;
    avatar_url: string | null;
    email: string | null;
    phone: string | null;
    alt_contact: string | null;
  };
  luggage?: {
    name: string;
    type?: LuggageType;
    brand: string | null;
    colour: string | null;
    size: string | null;
    description: string | null;
    distinguishing_features: string | null;
    image_url: string | null;
  };
  travel?: {
    departure_city: string | null;
    departure_country: string | null;
    destination_city: string | null;
    destination_country: string | null;
    airline: string | null;
    flight_number: string | null;
    departure_date: string | null;
    return_date: string | null;
    notes: string | null;
  } | null;
  allow_contact_form?: boolean;
};

export type TagListRow = {
  id: string;
  token: string;
  status: TagStatus;
  created_at: string;
  updated_at: string;
  activated_at: string | null;
  luggage_profiles:
    | {
        id: string;
        luggage_name: string;
        luggage_type: LuggageType;
        destination_city: string | null;
        destination_country: string | null;
        is_lost: boolean;
        updated_at: string;
        privacy_settings: { allow_contact_form: boolean } | null;
      }
    | null;
};

export type AdminTagRow = {
  id: string;
  token: string;
  status: TagStatus;
  nfc_uid: string | null;
  created_at: string;
  activated_at: string | null;
  activation_expires_at: string | null;
  profiles: { full_name: string } | null;
  production_batches: { id: string; batch_name: string; code_generation: number } | null;
};

export type ContactMessageRow = {
  id: string;
  sender_name: string;
  sender_email: string;
  message: string;
  created_at: string;
  read_at: string | null;
  luggage_profiles: {
    luggage_name: string;
    tag_id: string;
    tags: { token: string } | null;
  } | null;
};

export type LuggageEditorData = {
  id: string;
  tag_id: string;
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
  privacy_settings: PrivacySettings | null;
};

/** Travel is only meaningful when at least one field carries a value. */
export function hasTravel(travel: PublicProfile["travel"]): boolean {
  if (!travel) return false;
  return Object.values(travel).some((value) => Boolean(value && String(value).trim()));
}
