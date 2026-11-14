-- BAG ID — core schema
-- Run in migration order (schema -> functions -> policies).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.tag_status as enum (
  'unassigned',
  'pending_activation',
  'active',
  'inactive',
  'lost',
  'revoked'
);

create type public.luggage_type as enum ('suitcase', 'backpack', 'travel_bag', 'other');

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  contact_email text,
  phone text,
  alt_contact text,
  avatar_url text,
  preferred_language text not null default 'en',
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Production
-- ---------------------------------------------------------------------------
create table public.production_batches (
  id uuid primary key default gen_random_uuid(),
  batch_name text not null,
  total_tags integer not null default 0 check (total_tags >= 0),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  -- Public identifier printed into the NFC tag. Random, never sequential.
  token text not null unique check (token ~ '^[A-Za-z0-9]{8,64}$'),
  nfc_uid text unique,
  owner_id uuid references public.profiles (id) on delete set null,
  status public.tag_status not null default 'unassigned',
  batch_id uuid references public.production_batches (id) on delete set null,
  -- Only the SHA-256 hash of the one-time activation code is stored.
  activation_code_hash text,
  activation_expires_at timestamptz,
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tags_owner_id_idx on public.tags (owner_id);
create index tags_status_idx on public.tags (status);
create index tags_batch_id_idx on public.tags (batch_id);
create unique index tags_activation_code_hash_idx
  on public.tags (activation_code_hash)
  where activation_code_hash is not null;

-- ---------------------------------------------------------------------------
-- Luggage
-- ---------------------------------------------------------------------------
create table public.luggage_profiles (
  id uuid primary key default gen_random_uuid(),
  tag_id uuid not null unique references public.tags (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  luggage_name text not null check (char_length(luggage_name) between 1 and 80),
  luggage_type public.luggage_type not null default 'suitcase',
  brand text,
  colour text,
  size text,
  description text,
  distinguishing_features text,
  image_url text,
  is_lost boolean not null default false,
  lost_message text,
  departure_city text,
  departure_country text,
  destination_city text,
  destination_country text,
  airline text,
  flight_number text,
  departure_date date,
  return_date date,
  travel_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint luggage_dates_ordered check (
    departure_date is null or return_date is null or return_date >= departure_date
  )
);

create index luggage_profiles_owner_id_idx on public.luggage_profiles (owner_id);

create table public.privacy_settings (
  id uuid primary key default gen_random_uuid(),
  luggage_profile_id uuid not null unique references public.luggage_profiles (id) on delete cascade,
  show_owner_name boolean not null default true,
  show_avatar boolean not null default true,
  show_email boolean not null default false,
  show_phone boolean not null default false,
  show_alt_contact boolean not null default false,
  show_luggage_details boolean not null default true,
  show_travel_details boolean not null default true,
  show_airline boolean not null default true,
  show_flight_number boolean not null default true,
  show_travel_dates boolean not null default true,
  allow_contact_form boolean not null default true,
  auto_hide_expired_travel boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  luggage_profile_id uuid not null references public.luggage_profiles (id) on delete cascade,
  sender_name text not null check (char_length(sender_name) between 1 and 80),
  sender_email text not null check (char_length(sender_email) between 5 and 160),
  message text not null check (char_length(message) between 10 and 2000),
  sender_ip_hash text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index contact_messages_profile_idx
  on public.contact_messages (luggage_profile_id, created_at desc);
create index contact_messages_ip_idx
  on public.contact_messages (sender_ip_hash, created_at desc);

create table public.production_logs (
  id uuid primary key default gen_random_uuid(),
  tag_id uuid not null references public.tags (id) on delete cascade,
  nfc_uid text,
  status text not null check (status in ('pending', 'written', 'verified', 'failed', 'locked')),
  error_message text,
  written_at timestamptz,
  verified_at timestamptz,
  locked_at timestamptz,
  created_at timestamptz not null default now()
);

create index production_logs_tag_id_idx on public.production_logs (tag_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Timestamps + profile bootstrap
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger tags_set_updated_at
  before update on public.tags
  for each row execute function public.set_updated_at();

create trigger luggage_profiles_set_updated_at
  before update on public.luggage_profiles
  for each row execute function public.set_updated_at();

create trigger privacy_settings_set_updated_at
  before update on public.privacy_settings
  for each row execute function public.set_updated_at();

-- Every auth user gets exactly one profile row.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(left(btrim(new.raw_user_meta_data ->> 'full_name'), 120), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
