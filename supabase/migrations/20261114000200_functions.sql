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
