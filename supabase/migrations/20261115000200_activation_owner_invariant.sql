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
