-- BAG ID — activation and privilege invariants.
--
-- STAGING / LOCAL ONLY. Never point this at production, even though it rolls
-- back: it inserts auth users and tags that would be visible until rollback.
--
-- Requires: a Supabase database (auth schema + anon/authenticated/service_role)
-- with every migration applied.
--
--   psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/activation_invariants.sql
--
-- Everything runs in one transaction and ends with rollback, so the test users,
-- tags, luggage profiles and privacy rows never persist. A failure mid-way
-- aborts the transaction; the connection close rolls it back as well.

\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-4000-8000-000000000001', 'activation-test-a@example.invalid', now(), '{}', '{}'),
  ('00000000-0000-4000-8000-000000000002', 'activation-test-b@example.invalid', now(), '{}', '{}');

insert into public.tags (id, token, status, activation_code_hash, activation_expires_at)
values
  -- 011: normal activation.
  ('00000000-0000-4000-8000-000000000011', 'ACTIVATIONTEST01', 'unassigned', repeat('a', 64), now() + interval '1 day'),
  -- 012: eligible status but already owned by user B; must never be reassigned.
  ('00000000-0000-4000-8000-000000000012', 'ACTIVATIONTEST02', 'unassigned', repeat('b', 64), now() + interval '1 day'),
  -- 013: revoked even though a code hash is still present.
  ('00000000-0000-4000-8000-000000000013', 'ACTIVATIONTEST03', 'revoked', repeat('c', 64), now() + interval '1 day'),
  -- 014: unassigned but the code has expired.
  ('00000000-0000-4000-8000-000000000014', 'ACTIVATIONTEST04', 'unassigned', repeat('d', 64), now() - interval '1 day'),
  -- 015: claimable, used to check the luggage-type fallback.
  ('00000000-0000-4000-8000-000000000015', 'ACTIVATIONTEST05', 'unassigned', repeat('e', 64), now() + interval '1 day');

update public.tags
set owner_id = '00000000-0000-4000-8000-000000000002'
where id = '00000000-0000-4000-8000-000000000012';

do $$
declare
  v_result jsonb;
  v_tag public.tags;
  v_luggage integer;
  v_privacy integer;
begin
  -- ---------------------------------------------------------------------------
  -- 1. A valid code on an unassigned, ownerless tag activates it exactly once.
  -- ---------------------------------------------------------------------------
  select public.activate_tag(
    repeat('a', 64),
    '00000000-0000-4000-8000-000000000001',
    'Test suitcase',
    'suitcase'
  ) into v_result;

  if (v_result ->> 'ok')::boolean is not true then
    raise exception 'normal activation was rejected: %', v_result;
  end if;

  select * into v_tag from public.tags where id = '00000000-0000-4000-8000-000000000011';

  if v_tag.owner_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid then
    raise exception 'normal activation did not assign the owner (owner: %)', v_tag.owner_id;
  end if;
  if v_tag.status is distinct from 'active'::public.tag_status then
    raise exception 'normal activation left status at %', v_tag.status;
  end if;
  -- The one-time code must not survive the claim.
  if v_tag.activation_code_hash is not null then
    raise exception 'activation code hash was not cleared';
  end if;
  if v_tag.activation_expires_at is not null then
    raise exception 'activation expiry was not cleared';
  end if;
  if v_tag.activated_at is null then
    raise exception 'activated_at was not set';
  end if;
  if v_tag.token is distinct from 'ACTIVATIONTEST01' then
    raise exception 'tag token changed to %', v_tag.token;
  end if;
  if (v_result ->> 'tag_id') is distinct from v_tag.id::text then
    raise exception 'activate_tag returned tag_id % for tag %', v_result ->> 'tag_id', v_tag.id;
  end if;

  select count(*) into v_luggage
  from public.luggage_profiles where tag_id = v_tag.id;
  if v_luggage is distinct from 1 then
    raise exception 'expected exactly 1 luggage profile, found %', v_luggage;
  end if;

  select count(*) into v_privacy
  from public.privacy_settings ps
  join public.luggage_profiles lp on lp.id = ps.luggage_profile_id
  where lp.tag_id = v_tag.id;
  if v_privacy is distinct from 1 then
    raise exception 'expected exactly 1 privacy row, found %', v_privacy;
  end if;

  -- ---------------------------------------------------------------------------
  -- 2. Reusing the same code must fail and must not create a second profile.
  -- ---------------------------------------------------------------------------
  select public.activate_tag(
    repeat('a', 64),
    '00000000-0000-4000-8000-000000000002',
    'Second claim',
    'backpack'
  ) into v_result;

  if (v_result ->> 'ok')::boolean is distinct from false then
    raise exception 'activation code was reusable: %', v_result;
  end if;
  if (v_result ->> 'error') is distinct from 'invalid_code' then
    raise exception 'code reuse returned error % instead of invalid_code', v_result ->> 'error';
  end if;

  select * into v_tag from public.tags where id = '00000000-0000-4000-8000-000000000011';
  if v_tag.owner_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid then
    raise exception 'code reuse changed the owner to %', v_tag.owner_id;
  end if;

  select count(*) into v_luggage
  from public.luggage_profiles where tag_id = '00000000-0000-4000-8000-000000000011';
  if v_luggage is distinct from 1 then
    raise exception 'code reuse created an extra profile (count: %)', v_luggage;
  end if;

  -- ---------------------------------------------------------------------------
  -- 3. A tag already owned by someone else cannot be claimed, even with a
  --    matching code, and the failed attempt changes nothing.
  -- ---------------------------------------------------------------------------
  select public.activate_tag(
    repeat('b', 64),
    '00000000-0000-4000-8000-000000000001',
    'Stolen suitcase',
    'suitcase'
  ) into v_result;

  if (v_result ->> 'ok')::boolean is distinct from false then
    raise exception 'owned tag activation was not rejected: %', v_result;
  end if;
  if (v_result ->> 'error') is distinct from 'invalid_code' then
    raise exception 'owned tag returned error % instead of invalid_code', v_result ->> 'error';
  end if;

  select * into v_tag from public.tags where id = '00000000-0000-4000-8000-000000000012';
  if v_tag.owner_id is distinct from '00000000-0000-4000-8000-000000000002'::uuid then
    raise exception 'owned tag owner changed to %', v_tag.owner_id;
  end if;
  if v_tag.status is distinct from 'unassigned'::public.tag_status then
    raise exception 'owned tag status changed to %', v_tag.status;
  end if;
  if v_tag.activation_code_hash is distinct from repeat('b', 64) then
    raise exception 'failed claim mutated the activation code hash';
  end if;

  select count(*) into v_luggage
  from public.luggage_profiles where tag_id = '00000000-0000-4000-8000-000000000012';
  if v_luggage is distinct from 0 then
    raise exception 'failed claim created % luggage profile(s)', v_luggage;
  end if;

  -- ---------------------------------------------------------------------------
  -- 4. Revoked tags are not eligible even with a code hash present.
  -- ---------------------------------------------------------------------------
  select public.activate_tag(
    repeat('c', 64),
    '00000000-0000-4000-8000-000000000001',
    'Revoked suitcase',
    'suitcase'
  ) into v_result;

  if (v_result ->> 'ok')::boolean is distinct from false then
    raise exception 'revoked tag activation was not rejected: %', v_result;
  end if;
  if (v_result ->> 'error') is distinct from 'invalid_code' then
    raise exception 'revoked tag returned error % instead of invalid_code', v_result ->> 'error';
  end if;

  select * into v_tag from public.tags where id = '00000000-0000-4000-8000-000000000013';
  if v_tag.status is distinct from 'revoked'::public.tag_status then
    raise exception 'revoked tag status changed to %', v_tag.status;
  end if;
  if v_tag.owner_id is not null then
    raise exception 'revoked tag gained owner %', v_tag.owner_id;
  end if;

  -- ---------------------------------------------------------------------------
  -- 5. An expired code is rejected and the tag stays unclaimed.
  -- ---------------------------------------------------------------------------
  select public.activate_tag(
    repeat('d', 64),
    '00000000-0000-4000-8000-000000000001',
    'Expired suitcase',
    'suitcase'
  ) into v_result;

  if (v_result ->> 'ok')::boolean is distinct from false then
    raise exception 'expired code was accepted: %', v_result;
  end if;
  if (v_result ->> 'error') is distinct from 'expired' then
    raise exception 'expired code returned error % instead of expired', v_result ->> 'error';
  end if;

  select * into v_tag from public.tags where id = '00000000-0000-4000-8000-000000000014';
  if v_tag.owner_id is not null then
    raise exception 'expired tag gained owner %', v_tag.owner_id;
  end if;
  if v_tag.status is distinct from 'unassigned'::public.tag_status then
    raise exception 'expired tag status changed to %', v_tag.status;
  end if;
  if v_tag.activation_code_hash is distinct from repeat('d', 64) then
    raise exception 'expired attempt consumed the activation code hash';
  end if;

  -- ---------------------------------------------------------------------------
  -- 6. The caller must own a profile; a valid code alone is not enough.
  -- ---------------------------------------------------------------------------
  select public.activate_tag(
    repeat('a', 64),
    '00000000-0000-4000-8000-0000000000ff',
    'Ghost suitcase',
    'suitcase'
  ) into v_result;

  if (v_result ->> 'ok')::boolean is distinct from false then
    raise exception 'activation without a profile was accepted: %', v_result;
  end if;
  if (v_result ->> 'error') is distinct from 'no_profile' then
    raise exception 'unknown owner returned error % instead of no_profile', v_result ->> 'error';
  end if;

  -- ---------------------------------------------------------------------------
  -- 7. Malformed or unknown hashes are rejected without touching any row.
  -- ---------------------------------------------------------------------------
  foreach v_result in array array[
    public.activate_tag(null, '00000000-0000-4000-8000-000000000001', 'Null', 'suitcase'),
    public.activate_tag('', '00000000-0000-4000-8000-000000000001', 'Empty', 'suitcase'),
    public.activate_tag('abc', '00000000-0000-4000-8000-000000000001', 'Short', 'suitcase'),
    public.activate_tag(repeat('z', 64), '00000000-0000-4000-8000-000000000001', 'Unknown', 'suitcase')
  ]
  loop
    if (v_result ->> 'ok')::boolean is distinct from false then
      raise exception 'malformed code was accepted: %', v_result;
    end if;
    if (v_result ->> 'error') is distinct from 'invalid_code' then
      raise exception 'malformed code returned error % instead of invalid_code', v_result ->> 'error';
    end if;
  end loop;

  -- Invalid luggage types fall back to suitcase instead of failing the claim.
  select public.activate_tag(
    repeat('e', 64),
    '00000000-0000-4000-8000-000000000001',
    'Odd type',
    'spaceship'
  ) into v_result;
  if (v_result ->> 'ok')::boolean is not true then
    raise exception 'unknown luggage type blocked activation: %', v_result;
  end if;
  select * into v_tag from public.tags where id = '00000000-0000-4000-8000-000000000015';
  if v_tag.owner_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid then
    raise exception 'type fallback tag was not claimed (owner: %)', v_tag.owner_id;
  end if;
  if (
    select lp.luggage_type
    from public.luggage_profiles lp
    where lp.tag_id = '00000000-0000-4000-8000-000000000015'
  ) is distinct from 'suitcase'::public.luggage_type then
    raise exception 'unknown luggage type was not normalised to suitcase';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: the browser roles must not be able to reach the write paths.
-- ---------------------------------------------------------------------------
do $$
begin
  if has_function_privilege('anon', 'public.activate_tag(text, uuid, text, text)', 'execute') then
    raise exception 'anon can execute activate_tag';
  end if;
  if has_function_privilege('authenticated', 'public.activate_tag(text, uuid, text, text)', 'execute') then
    raise exception 'authenticated can execute activate_tag';
  end if;
  if not has_function_privilege('service_role', 'public.activate_tag(text, uuid, text, text)', 'execute') then
    raise exception 'service_role lost execute on activate_tag';
  end if;

  if has_function_privilege('anon', 'public.submit_contact_message(text, text, text, text, text)', 'execute') then
    raise exception 'anon can execute submit_contact_message';
  end if;
  if has_function_privilege('authenticated', 'public.submit_contact_message(text, text, text, text, text)', 'execute') then
    raise exception 'authenticated can execute submit_contact_message';
  end if;
  if not has_function_privilege('service_role', 'public.submit_contact_message(text, text, text, text, text)', 'execute') then
    raise exception 'service_role lost execute on submit_contact_message';
  end if;

  if not has_function_privilege('anon', 'public.get_public_profile(text)', 'execute') then
    raise exception 'anon cannot execute get_public_profile';
  end if;

  -- anon must never read the underlying tables directly.
  if has_table_privilege('anon', 'public.tags', 'select') then
    raise exception 'anon can select public.tags';
  end if;
  if has_table_privilege('anon', 'public.profiles', 'select') then
    raise exception 'anon can select public.profiles';
  end if;
  if has_table_privilege('anon', 'public.luggage_profiles', 'select') then
    raise exception 'anon can select public.luggage_profiles';
  end if;
  if has_table_privilege('anon', 'public.contact_messages', 'select') then
    raise exception 'anon can select public.contact_messages';
  end if;

  -- Owners cannot write tag state directly; that path is service-role only.
  if has_table_privilege('authenticated', 'public.tags', 'insert')
     or has_table_privilege('authenticated', 'public.tags', 'update')
     or has_table_privilege('authenticated', 'public.tags', 'delete') then
    raise exception 'authenticated can write public.tags';
  end if;
  if has_table_privilege('authenticated', 'public.contact_messages', 'insert') then
    raise exception 'authenticated can insert public.contact_messages';
  end if;
end;
$$;

rollback;
