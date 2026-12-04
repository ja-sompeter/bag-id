-- BAG ID — atomic production batches.
--
-- Both functions execute as a single PostgreSQL transaction: any error rolls the whole
-- call back, so a batch can never be half-created and a re-issue can never be partial.
-- They are service_role-only. Admin authorization stays in the Next.js route; the
-- service-role key never leaves the server.
--
-- Plaintext activation codes never reach the database: only HMAC hashes are passed in.
--
-- Locking: reissue_batch_codes locks the batch row first, then every eligible tag row
-- (FOR UPDATE), so it cannot interleave with activate_tag (which locks its tag row) or
-- with another re-issue.
--
-- Optimistic concurrency: every successful re-issue bumps production_batches.code_generation.
-- A caller must present the generation it read; a stale request is refused before any hash
-- is written, so two concurrent re-issues can never both return usable CSVs.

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
