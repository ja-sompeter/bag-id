-- BAG ID — complete schema setup for a fresh Supabase project.

-- Paste this entire file into Supabase Dashboard → SQL Editor → Run.

-- It is the concatenation of supabase/migrations/*.sql in order.


-- ===========================================================================
-- FILE: supabase/migrations/20261114000100_schema.sql
-- ===========================================================================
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

-- ===========================================================================
-- FILE: supabase/migrations/20261114000200_functions.sql
-- ===========================================================================
-- BAG ID — server-side functions
-- These are the only paths that touch data across users.

create or replace function public.is_admin(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = p_user), false);
$$;

/*
 * Public profile payload. Returns ONLY fields the owner has published.
 * Inactive / revoked / unassigned tags return their status and nothing else.
 */
create or replace function public.get_public_profile(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when t.id is null then null
    when t.status not in ('active', 'lost') then jsonb_build_object('status', t.status)
    -- An orphaned tag (owner removed outside the app) must never expose a hollow profile.
    when lp.id is null then jsonb_build_object('status', 'inactive')
    else jsonb_build_object(
      'status', t.status,
      'lost', coalesce(lp.is_lost, false),
      'lost_message', case when lp.is_lost then lp.lost_message end,
      'owner', jsonb_build_object(
        'display_name', case when coalesce(ps.show_owner_name, true) then nullif(btrim(p.full_name), '') end,
        'avatar_url', case when coalesce(ps.show_avatar, true) then p.avatar_url end,
        'email', case when ps.show_email then coalesce(nullif(btrim(p.contact_email), ''), u.email) end,
        'phone', case when ps.show_phone then p.phone end,
        'alt_contact', case when ps.show_alt_contact then p.alt_contact end
      ),
      'luggage', jsonb_build_object(
        'name', lp.luggage_name,
        'type', case when coalesce(ps.show_luggage_details, true) then coalesce(lp.luggage_type, 'suitcase') end,
        'brand', case when coalesce(ps.show_luggage_details, true) then lp.brand end,
        'colour', case when coalesce(ps.show_luggage_details, true) then lp.colour end,
        'size', case when coalesce(ps.show_luggage_details, true) then lp.size end,
        'description', case when coalesce(ps.show_luggage_details, true) then lp.description end,
        'distinguishing_features', case when coalesce(ps.show_luggage_details, true) then lp.distinguishing_features end,
        'image_url', case when coalesce(ps.show_luggage_details, true) then lp.image_url end
      ),
      'travel', case
        when coalesce(ps.show_travel_details, true)
          and (
            not coalesce(ps.auto_hide_expired_travel, true)
            or lp.return_date is null
            or lp.return_date >= current_date
          )
        then jsonb_build_object(
          'departure_city', lp.departure_city,
          'departure_country', lp.departure_country,
          'destination_city', lp.destination_city,
          'destination_country', lp.destination_country,
          'airline', case when coalesce(ps.show_airline, true) then lp.airline end,
          'flight_number', case when coalesce(ps.show_flight_number, true) then lp.flight_number end,
          'departure_date', case when coalesce(ps.show_travel_dates, true) then lp.departure_date end,
          'return_date', case when coalesce(ps.show_travel_dates, true) then lp.return_date end,
          'notes', lp.travel_notes
        )
      end,
      'allow_contact_form', coalesce(ps.allow_contact_form, true)
    )
  end
  from public.tags t
  left join public.luggage_profiles lp on lp.tag_id = t.id
  left join public.privacy_settings ps on ps.luggage_profile_id = lp.id
  left join public.profiles p on p.id = t.owner_id
  left join auth.users u on u.id = t.owner_id
  where t.token = p_token;
$$;

/*
 * Finder -> owner message. Insert + rate limits happen atomically server-side,
 * so the anon key never needs INSERT on contact_messages.
 */
create or replace function public.submit_contact_message(
  p_token text,
  p_name text,
  p_email text,
  p_message text,
  p_ip_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile_id uuid;
  v_owner_id uuid;
  v_luggage_name text;
  v_allow boolean;
  v_recent_by_ip integer;
  v_recent_by_profile integer;
begin
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 80
     or char_length(btrim(coalesce(p_email, ''))) not between 5 and 160
     or char_length(btrim(coalesce(p_message, ''))) not between 10 and 2000 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  select lp.id, lp.owner_id, lp.luggage_name, coalesce(ps.allow_contact_form, true)
    into v_profile_id, v_owner_id, v_luggage_name, v_allow
  from public.tags t
  join public.luggage_profiles lp on lp.tag_id = t.id
  left join public.privacy_settings ps on ps.luggage_profile_id = lp.id
  where t.token = p_token
    and t.status in ('active', 'lost');

  if v_profile_id is null then
    return jsonb_build_object('ok', false, 'error', 'unavailable');
  end if;
  if not v_allow then
    return jsonb_build_object('ok', false, 'error', 'disabled');
  end if;

  select count(*) into v_recent_by_ip
  from public.contact_messages
  where sender_ip_hash = p_ip_hash
    and created_at > now() - interval '10 minutes';

  if v_recent_by_ip >= 5 then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  select count(*) into v_recent_by_profile
  from public.contact_messages
  where luggage_profile_id = v_profile_id
    and created_at > now() - interval '1 hour';

  if v_recent_by_profile >= 15 then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  insert into public.contact_messages (luggage_profile_id, sender_name, sender_email, message, sender_ip_hash)
  values (v_profile_id, btrim(p_name), lower(btrim(p_email)), btrim(p_message), p_ip_hash);

  return jsonb_build_object(
    'ok', true,
    'owner_id', v_owner_id,
    'luggage_name', v_luggage_name
  );
end;
$$;

/*
 * Claims a tag with a one-time code. The code is stored hashed; a successful
 * claim clears the hash so the same code can never be used again.
 */
create or replace function public.activate_tag(
  p_code_hash text,
  p_owner uuid,
  p_luggage_name text,
  p_luggage_type text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tag public.tags;
  v_profile_id uuid;
begin
  if p_code_hash is null or char_length(p_code_hash) < 32 then
    return jsonb_build_object('ok', false, 'error', 'invalid_code');
  end if;

  if not exists (select 1 from public.profiles where id = p_owner) then
    return jsonb_build_object('ok', false, 'error', 'no_profile');
  end if;

  select * into v_tag
  from public.tags
  where activation_code_hash = p_code_hash
    and status in ('unassigned', 'pending_activation')
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_code');
  end if;

  if v_tag.activation_expires_at is not null and v_tag.activation_expires_at < now() then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  update public.tags
  set owner_id = p_owner,
      status = 'active',
      activated_at = now(),
      activation_code_hash = null,
      activation_expires_at = null
  where id = v_tag.id;

  insert into public.luggage_profiles (tag_id, owner_id, luggage_name, luggage_type)
  values (
    v_tag.id,
    p_owner,
    coalesce(nullif(btrim(p_luggage_name), ''), 'My luggage'),
    case
      when p_luggage_type in ('suitcase', 'backpack', 'travel_bag', 'other')
        then p_luggage_type::public.luggage_type
      else 'suitcase'::public.luggage_type
    end
  )
  returning id into v_profile_id;

  insert into public.privacy_settings (luggage_profile_id) values (v_profile_id);

  return jsonb_build_object(
    'ok', true,
    'tag_id', v_tag.id,
    'profile_id', v_profile_id,
    'token', v_tag.token
  );
end;
$$;

-- ===========================================================================
-- FILE: supabase/migrations/20261114000300_policies.sql
-- ===========================================================================
-- BAG ID — row level security and privileges
-- Principles:
--   * anon gets no table privileges at all; public pages read via get_public_profile().
--   * authenticated users see only their own rows (enforced by RLS).
--   * tag ownership, activation and admin writes go through service_role on the server.

alter table public.profiles enable row level security;
alter table public.tags enable row level security;
alter table public.luggage_profiles enable row level security;
alter table public.privacy_settings enable row level security;
alter table public.contact_messages enable row level security;
alter table public.production_batches enable row level security;
alter table public.production_logs enable row level security;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin(auth.uid()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- tags — read-only for owners; writes are service-role only
-- ---------------------------------------------------------------------------
create policy tags_select_own on public.tags
  for select to authenticated
  using (owner_id = auth.uid() or public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- luggage profiles
-- ---------------------------------------------------------------------------
create policy luggage_select_own on public.luggage_profiles
  for select to authenticated
  using (owner_id = auth.uid() or public.is_admin(auth.uid()));

create policy luggage_update_own on public.luggage_profiles
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy luggage_insert_own on public.luggage_profiles
  for insert to authenticated
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.tags t
      where t.id = tag_id and t.owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- privacy settings
-- ---------------------------------------------------------------------------
create policy privacy_select_own on public.privacy_settings
  for select to authenticated
  using (
    exists (
      select 1 from public.luggage_profiles lp
      where lp.id = luggage_profile_id and lp.owner_id = auth.uid()
    )
    or public.is_admin(auth.uid())
  );

create policy privacy_update_own on public.privacy_settings
  for update to authenticated
  using (
    exists (
      select 1 from public.luggage_profiles lp
      where lp.id = luggage_profile_id and lp.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.luggage_profiles lp
      where lp.id = luggage_profile_id and lp.owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- contact messages — owner inbox only; inserts happen via service_role
-- ---------------------------------------------------------------------------
create policy messages_select_own on public.contact_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.luggage_profiles lp
      where lp.id = luggage_profile_id and lp.owner_id = auth.uid()
    )
  );

create policy messages_update_own on public.contact_messages
  for update to authenticated
  using (
    exists (
      select 1 from public.luggage_profiles lp
      where lp.id = luggage_profile_id and lp.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.luggage_profiles lp
      where lp.id = luggage_profile_id and lp.owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- production (admin read; writes service-role only)
-- ---------------------------------------------------------------------------
create policy batches_admin_select on public.production_batches
  for select to authenticated
  using (public.is_admin(auth.uid()));

create policy logs_admin_select on public.production_logs
  for select to authenticated
  using (public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- Privileges: strip defaults, grant the minimum
-- ---------------------------------------------------------------------------
revoke all on public.profiles from anon, authenticated;
revoke all on public.tags from anon, authenticated;
revoke all on public.luggage_profiles from anon, authenticated;
revoke all on public.privacy_settings from anon, authenticated;
revoke all on public.contact_messages from anon, authenticated;
revoke all on public.production_batches from anon, authenticated;
revoke all on public.production_logs from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, contact_email, phone, alt_contact, avatar_url, preferred_language)
  on public.profiles to authenticated;

grant select on public.tags to authenticated;

grant select on public.luggage_profiles to authenticated;
grant insert, update (
  luggage_name, luggage_type, brand, colour, size, description,
  distinguishing_features, image_url, is_lost, lost_message,
  departure_city, departure_country, destination_city, destination_country,
  airline, flight_number, departure_date, return_date, travel_notes
) on public.luggage_profiles to authenticated;

grant select on public.privacy_settings to authenticated;
grant update (
  show_owner_name, show_avatar, show_email, show_phone, show_alt_contact,
  show_luggage_details, show_travel_details, show_airline, show_flight_number,
  show_travel_dates, allow_contact_form, auto_hide_expired_travel
) on public.privacy_settings to authenticated;

grant select on public.contact_messages to authenticated;
grant update (read_at) on public.contact_messages to authenticated;

grant select on public.production_batches to authenticated;
grant select on public.production_logs to authenticated;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke all on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated;

revoke all on function public.get_public_profile(text) from public;
grant execute on function public.get_public_profile(text) to anon, authenticated;

revoke all on function public.submit_contact_message(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_contact_message(text, text, text, text, text) to service_role;

revoke all on function public.activate_tag(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.activate_tag(text, uuid, text, text) to service_role;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage: public read, owner-only writes in their own folder
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy media_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'media');

create policy media_owner_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy media_owner_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy media_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ===========================================================================
-- FILE: supabase/migrations/20261115000100_hardening.sql
-- ===========================================================================
-- BAG ID — tag revocation is terminal.
-- The owner UI hides reactivation for revoked tags, but the server action and
-- database must enforce it too. A support restore requires an explicit SQL
-- change; ordinary clients cannot undo revocation.

create or replace function public.prevent_revoked_tag_reactivation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.status = 'revoked' and new.status <> 'revoked' then
    raise exception 'Revoked tags cannot be reactivated.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists tags_revoked_is_terminal on public.tags;
create trigger tags_revoked_is_terminal
  before update of status on public.tags
  for each row
  execute function public.prevent_revoked_tag_reactivation();


-- ===========================================================================
-- FILE: supabase/migrations/20261115000200_activation_owner_invariant.sql
-- ===========================================================================
-- BAG ID — activation may only claim an ownerless tag.
-- Eligibility is still limited to unassigned/pending_activation; this adds the
-- ownership invariant so a malformed or manually edited row cannot be reassigned.
-- Existing hashing, locking, expiry, rate limiting and revocation behavior is preserved.

create or replace function public.activate_tag(
  p_code_hash text,
  p_owner uuid,
  p_luggage_name text,
  p_luggage_type text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tag public.tags;
  v_profile_id uuid;
begin
  if p_code_hash is null or char_length(p_code_hash) < 32 then
    return jsonb_build_object('ok', false, 'error', 'invalid_code');
  end if;

  if not exists (select 1 from public.profiles where id = p_owner) then
    return jsonb_build_object('ok', false, 'error', 'no_profile');
  end if;

  select * into v_tag
  from public.tags
  where activation_code_hash = p_code_hash
    and status in ('unassigned', 'pending_activation')
    and owner_id is null
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_code');
  end if;

  if v_tag.activation_expires_at is not null and v_tag.activation_expires_at < now() then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  update public.tags
  set owner_id = p_owner,
      status = 'active',
      activated_at = now(),
      activation_code_hash = null,
      activation_expires_at = null
  where id = v_tag.id;

  insert into public.luggage_profiles (tag_id, owner_id, luggage_name, luggage_type)
  values (
    v_tag.id,
    p_owner,
    coalesce(nullif(btrim(p_luggage_name), ''), 'My luggage'),
    case
      when p_luggage_type in ('suitcase', 'backpack', 'travel_bag', 'other')
        then p_luggage_type::public.luggage_type
      else 'suitcase'::public.luggage_type
    end
  )
  returning id into v_profile_id;

  insert into public.privacy_settings (luggage_profile_id) values (v_profile_id);

  return jsonb_build_object(
    'ok', true,
    'tag_id', v_tag.id,
    'profile_id', v_profile_id,
    'token', v_tag.token
  );
end;
$$;

revoke all on function public.activate_tag(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.activate_tag(text, uuid, text, text) to service_role;
alter table public.production_batches
  add column if not exists code_generation integer not null default 0
  check (code_generation >= 0);

create or replace function public.create_production_batch(
  p_batch_name text,
  p_created_by uuid,
  p_tags jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_batch_id uuid;
  v_expected integer;
  v_inserted integer;
  v_tags jsonb;
begin
  if p_batch_name is null or btrim(p_batch_name) = '' or char_length(btrim(p_batch_name)) > 80 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;

  if p_created_by is null or not exists (select 1 from public.profiles where id = p_created_by) then
    return jsonb_build_object('ok', false, 'error', 'no_profile');
  end if;

  if p_tags is null or jsonb_typeof(p_tags) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'invalid_tags');
  end if;

  v_expected := jsonb_array_length(p_tags);
  if v_expected < 1 or v_expected > 200 then
    return jsonb_build_object('ok', false, 'error', 'invalid_tags');
  end if;

  -- Validate the whole payload before writing anything. A duplicate token or hash
  -- raises a unique violation below, which aborts the transaction.
  if exists (
    select 1
    from jsonb_to_recordset(p_tags) as t(token text, code_hash text, expires_at timestamptz)
    where t.token is null
       or t.token !~ '^[A-Za-z0-9]{8,64}$'
       or t.code_hash is null
       or t.code_hash !~ '^[0-9a-f]{64}$'
       or t.expires_at is null
       or t.expires_at <= now()
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid_tags');
  end if;

  insert into public.production_batches (batch_name, total_tags, created_by)
  values (btrim(p_batch_name), v_expected, p_created_by)
  returning id into v_batch_id;

  insert into public.tags (token, status, batch_id, activation_code_hash, activation_expires_at)
  select t.token, 'unassigned', v_batch_id, t.code_hash, t.expires_at
  from jsonb_to_recordset(p_tags) as t(token text, code_hash text, expires_at timestamptz);

  get diagnostics v_inserted = row_count;

  if v_inserted <> v_expected then
    raise exception 'production batch insert count mismatch'
      using errcode = 'P0001';
  end if;

  select coalesce(
           jsonb_agg(jsonb_build_object('id', g.id, 'token', g.token) order by g.token),
           '[]'::jsonb
         )
  into v_tags
  from public.tags g
  where g.batch_id = v_batch_id;

  return jsonb_build_object('ok', true, 'batch_id', v_batch_id, 'tags', v_tags);
end;
$$;

-- Drop the two-argument version from any earlier application of this migration; a
-- different signature would otherwise leave the old, generation-unaware overload behind.
drop function if exists public.reissue_batch_codes(uuid, jsonb);

create or replace function public.reissue_batch_codes(
  p_batch_id uuid,
  p_expected_generation integer,
  p_tags jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_generation integer;
  v_expected integer;
  v_eligible integer;
  v_distinct integer;
  v_updated integer;
  v_expired integer;
  v_tags jsonb;
begin
  if p_batch_id is null then
    return jsonb_build_object('ok', false, 'error', 'missing_batch');
  end if;

  if p_expected_generation is null or p_expected_generation < 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_generation');
  end if;

  -- Lock the batch and read its generation in one statement. Every re-issue of a batch
  -- serialises here; a request that prepared against an older generation is refused
  -- before it can touch an activation hash.
  select code_generation into v_generation
  from public.production_batches
  where id = p_batch_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'missing_batch');
  end if;

  if v_generation is distinct from p_expected_generation then
    return jsonb_build_object('ok', false, 'error', 'stale_generation', 'generation', v_generation);
  end if;

  if p_tags is null or jsonb_typeof(p_tags) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'invalid_tags');
  end if;

  v_expected := jsonb_array_length(p_tags);
  if v_expected < 1 or v_expected > 500 then
    return jsonb_build_object('ok', false, 'error', 'invalid_tags');
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_tags) as t(tag_id uuid, code_hash text)
    where t.tag_id is null
       or t.code_hash is null
       or t.code_hash !~ '^[0-9a-f]{64}$'
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid_tags');
  end if;

  select count(distinct t.tag_id) into v_distinct
  from jsonb_to_recordset(p_tags) as t(tag_id uuid, code_hash text);
  if v_distinct <> v_expected then
    return jsonb_build_object('ok', false, 'error', 'changed');
  end if;

  -- Lock every eligible tag. Rows claimed or altered by anyone else are excluded by
  -- the predicate, which PostgreSQL re-evaluates after the lock is granted.
  perform 1
  from public.tags
  where batch_id = p_batch_id
    and status in ('unassigned', 'pending_activation')
    and owner_id is null
  order by id
  for update;

  select count(*) into v_eligible
  from public.tags
  where batch_id = p_batch_id
    and status in ('unassigned', 'pending_activation')
    and owner_id is null;

  if v_eligible = 0 then
    return jsonb_build_object('ok', false, 'error', 'no_eligible');
  end if;

  -- The caller must describe exactly the eligible set: nothing added, removed or claimed
  -- since it prepared the payload. Never re-issue around a concurrent change.
  if v_eligible <> v_expected then
    return jsonb_build_object('ok', false, 'error', 'changed');
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_tags) as t(tag_id uuid, code_hash text)
    where not exists (
      select 1
      from public.tags g
      where g.id = t.tag_id
        and g.batch_id = p_batch_id
        and g.status in ('unassigned', 'pending_activation')
        and g.owner_id is null
    )
  ) then
    return jsonb_build_object('ok', false, 'error', 'changed');
  end if;

  -- Never mint codes that are already expired, and never extend expiry silently.
  select count(*) into v_expired
  from public.tags
  where batch_id = p_batch_id
    and status in ('unassigned', 'pending_activation')
    and owner_id is null
    and activation_expires_at is not null
    and activation_expires_at <= now();

  if v_expired > 0 then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  update public.tags g
  set activation_code_hash = t.code_hash
  from jsonb_to_recordset(p_tags) as t(tag_id uuid, code_hash text)
  where g.id = t.tag_id
    and g.batch_id = p_batch_id
    and g.status in ('unassigned', 'pending_activation')
    and g.owner_id is null;

  get diagnostics v_updated = row_count;

  if v_updated <> v_expected then
    -- Raise rather than return: the transaction rolls back, so a partially re-issued
    -- batch can never survive.
    raise exception 're-issue updated % of % tags', v_updated, v_expected
      using errcode = 'P0001';
  end if;

  -- Only the request that matched the current generation gets here. Bump the generation
  -- in the same transaction as the hash writes, so the next re-issue must present this
  -- value and a concurrent one is refused as stale.
  update public.production_batches
  set code_generation = code_generation + 1
  where id = p_batch_id
  returning code_generation into v_generation;

  select coalesce(
           jsonb_agg(
             jsonb_build_object('id', g.id, 'token', g.token, 'expires_at', g.activation_expires_at)
             order by g.token
           ),
           '[]'::jsonb
         )
  into v_tags
  from public.tags g
  where g.batch_id = p_batch_id
    and g.status in ('unassigned', 'pending_activation')
    and g.owner_id is null;

  return jsonb_build_object('ok', true, 'count', v_updated, 'generation', v_generation, 'tags', v_tags);
end;
$$;

revoke all on function public.create_production_batch(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.create_production_batch(text, uuid, jsonb) to service_role;

revoke all on function public.reissue_batch_codes(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.reissue_batch_codes(uuid, integer, jsonb) to service_role;
