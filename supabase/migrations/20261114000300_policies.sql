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
