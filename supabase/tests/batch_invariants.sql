-- BAG ID — production batch and re-issue transaction invariants.
--
-- STAGING / LOCAL ONLY. Never point this at production: it inserts auth users, batches
-- and tags that would be visible until the rollback.
--
-- Requires: a Supabase database (auth schema + anon/authenticated/service_role) with
-- every migration applied, including 20261117000100_batch_transactions.sql.
--
--   psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/batch_invariants.sql
--
-- Everything runs in one transaction that ends with rollback.
--
-- WHAT THIS FILE PROVES (real PostgreSQL, not mocks):
--   * create_production_batch is all-or-nothing, including a unique violation and a
--     validation failure discovered after the batch row would have been written.
--   * reissue_batch_codes is all-or-nothing: a statement-level failure raised after some
--     rows were already updated rolls every hash back.
--   * a stale payload (tag claimed, tag missing, duplicate tag ids) is refused without
--     changing any hash; expired codes are refused instead of re-issued.
--   * a stale generation is refused without changing any hash, and every successful
--     re-issue bumps the batch generation exactly once.
--   * a cross-batch tag id, duplicate hashes, a batch with no eligible tags and a creation
--     insert-count mismatch are refused without leaving partial data.
--   * the returned JSON contains no activation hash.
--   * the functions are service_role-only.
--
-- WHAT IT DOES NOT PROVE: literal two-connection races. A single psql session serialises
-- itself, so "one session activates while another re-issues" cannot be exercised here.
-- That safety comes from the locks in reissue_batch_codes (batch row FOR UPDATE, then
-- every eligible tag row FOR UPDATE) and needs two concurrent sessions to observe.
-- The generation comparison is also serialised by the batch row lock; this file proves
-- the comparison and the increment, not the two-connection interleaving.

\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values ('00000000-0000-4000-8000-0000000000a1', 'batch-test@example.invalid', now(), '{}', '{}');

insert into public.profiles (id, full_name)
values ('00000000-0000-4000-8000-0000000000a1', 'Batch Test')
on conflict (id) do nothing;

-- A trigger that fails on its second fire, so the re-issue transaction is interrupted
-- after at least one row has been updated.
create temp sequence batch_fail_counter;

create or replace function pg_temp.fail_second_update() returns trigger
language plpgsql as $$
declare
  v_n bigint;
begin
  v_n := nextval('pg_temp.batch_fail_counter');
  if v_n >= 2 then
    raise exception 'simulated re-issue failure after partial work'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger batch_test_failure
before update on public.tags
for each row
when (old.token like 'TXBATCHFAIL%')
execute function pg_temp.fail_second_update();

-- A BEFORE INSERT trigger that silently drops one row, so the RPC's insert-count check is
-- exercised with a real statement-level row count mismatch.
create or replace function pg_temp.skip_one_insert() returns trigger
language plpgsql as $$
begin
  if new.token = 'TXSKIP00000001' then
    return null;
  end if;
  return new;
end;
$$;

create trigger batch_test_skip_insert
before insert on public.tags
for each row
when (new.token = 'TXSKIP00000001')
execute function pg_temp.skip_one_insert();

do $$
declare
  v_result jsonb;
  v_batch uuid;
  v_batch_expired uuid;
  v_batch_fail uuid;
  v_count integer;
  v_before text[];
  v_after text[];
  v_tag_1 uuid;
  v_tag_2 uuid;
begin
  -- ---------------------------------------------------------------------------
  -- 1. Creation stores the batch, every tag, and the correct total in one call.
  -- ---------------------------------------------------------------------------
  select public.create_production_batch(
    'TX test batch',
    '00000000-0000-4000-8000-0000000000a1',
    jsonb_build_array(
      jsonb_build_object('token', 'TXBATCHTOKEN01', 'code_hash', repeat('1', 64), 'expires_at', now() + interval '30 days'),
      jsonb_build_object('token', 'TXBATCHTOKEN02', 'code_hash', repeat('2', 64), 'expires_at', now() + interval '30 days'),
      jsonb_build_object('token', 'TXBATCHTOKEN03', 'code_hash', repeat('3', 64), 'expires_at', now() + interval '30 days')
    )
  ) into v_result;

  if (v_result ->> 'ok')::boolean is not true then
    raise exception 'batch creation failed: %', v_result;
  end if;

  v_batch := (v_result ->> 'batch_id')::uuid;

  select count(*) into v_count from public.tags where batch_id = v_batch;
  if v_count <> 3 then
    raise exception 'expected 3 tags, got %', v_count;
  end if;

  if (select total_tags from public.production_batches where id = v_batch) <> 3 then
    raise exception 'total_tags does not match the number of tags created';
  end if;

  if exists (
    select 1 from public.tags
    where batch_id = v_batch
      and (status <> 'unassigned' or owner_id is not null or activation_code_hash is null)
  ) then
    raise exception 'created tags must be unassigned, ownerless and carry a code hash';
  end if;

  if v_result::text ~ '[0-9a-f]{64}' then
    raise exception 'batch creation response leaked an activation hash: %', v_result;
  end if;

  select id into v_tag_1 from public.tags where batch_id = v_batch and token = 'TXBATCHTOKEN01';
  select id into v_tag_2 from public.tags where batch_id = v_batch and token = 'TXBATCHTOKEN02';

  -- ---------------------------------------------------------------------------
  -- 2. A unique violation after the batch row insert rolls the whole call back.
  -- ---------------------------------------------------------------------------
  begin
    perform public.create_production_batch(
      'TX duplicate batch',
      '00000000-0000-4000-8000-0000000000a1',
      jsonb_build_array(
        jsonb_build_object('token', 'TXDUPLICATE0001', 'code_hash', repeat('4', 64), 'expires_at', now() + interval '30 days'),
        jsonb_build_object('token', 'TXDUPLICATE0001', 'code_hash', repeat('5', 64), 'expires_at', now() + interval '30 days')
      )
    );
    raise exception 'duplicate tokens must abort the transaction';
  exception when unique_violation then
    null; -- expected
  end;

  if exists (select 1 from public.production_batches where batch_name = 'TX duplicate batch') then
    raise exception 'a failed creation left its batch row behind';
  end if;
  if exists (select 1 from public.tags where token = 'TXDUPLICATE0001') then
    raise exception 'a failed creation left tags behind';
  end if;

  -- ---------------------------------------------------------------------------
  -- 2b. A statement that inserts fewer rows than declared aborts the whole batch.
  -- ---------------------------------------------------------------------------
  begin
    perform public.create_production_batch(
      'TX count mismatch batch',
      '00000000-0000-4000-8000-0000000000a1',
      jsonb_build_array(
        jsonb_build_object('token', 'TXCOUNTMATCH01', 'code_hash', repeat('e', 64), 'expires_at', now() + interval '30 days'),
        jsonb_build_object('token', 'TXSKIP00000001', 'code_hash', repeat('f', 64), 'expires_at', now() + interval '30 days')
      )
    );
    raise exception 'a skipped insert must abort the batch';
  exception when others then
    if position('insert count mismatch' in sqlerrm) = 0 then
      raise;
    end if;
  end;

  if exists (select 1 from public.production_batches where batch_name = 'TX count mismatch batch') then
    raise exception 'a count mismatch left its batch row behind';
  end if;
  if exists (select 1 from public.tags where token in ('TXCOUNTMATCH01', 'TXSKIP00000001')) then
    raise exception 'a count mismatch left tags behind';
  end if;

  -- ---------------------------------------------------------------------------
  -- 3. Validation failures write nothing (invalid token, hash, profile, expiry).
  -- ---------------------------------------------------------------------------
  select public.create_production_batch(
    'TX invalid batch',
    '00000000-0000-4000-8000-0000000000a1',
    jsonb_build_array(jsonb_build_object('token', 'BAD TOKEN', 'code_hash', 'not-a-hash', 'expires_at', now()))
  ) into v_result;
  if (v_result ->> 'error') is distinct from 'invalid_tags' then
    raise exception 'an invalid payload must be refused, got %', v_result;
  end if;

  select public.create_production_batch(
    'TX expired batch',
    '00000000-0000-4000-8000-0000000000a1',
    jsonb_build_array(
      jsonb_build_object('token', 'TXEXPIRED00001', 'code_hash', repeat('6', 64), 'expires_at', now() - interval '1 day')
    )
  ) into v_result;
  if (v_result ->> 'error') is distinct from 'invalid_tags' then
    raise exception 'an already-expired code must be refused at creation, got %', v_result;
  end if;

  select public.create_production_batch(
    'TX nobody batch',
    gen_random_uuid(),
    jsonb_build_array(
      jsonb_build_object('token', 'TXNOBODY000001', 'code_hash', repeat('7', 64), 'expires_at', now() + interval '30 days')
    )
  ) into v_result;
  if (v_result ->> 'error') is distinct from 'no_profile' then
    raise exception 'an unknown creator must be refused, got %', v_result;
  end if;

  if exists (select 1 from public.production_batches where batch_name in ('TX invalid batch', 'TX expired batch', 'TX nobody batch')) then
    raise exception 'a refused payload created a batch row';
  end if;

  -- ---------------------------------------------------------------------------
  -- 4. Re-issue replaces every eligible hash in one transaction.
  -- ---------------------------------------------------------------------------
  select public.reissue_batch_codes(
    v_batch,
    0,
    jsonb_build_array(
      jsonb_build_object('tag_id', v_tag_1, 'code_hash', repeat('a', 64)),
      jsonb_build_object('tag_id', v_tag_2, 'code_hash', repeat('b', 64)),
      jsonb_build_object(
        'tag_id', (select id from public.tags where batch_id = v_batch and token = 'TXBATCHTOKEN03'),
        'code_hash', repeat('c', 64)
      )
    )
  ) into v_result;

  if (v_result ->> 'ok')::boolean is not true or (v_result ->> 'count')::integer <> 3 then
    raise exception 're-issue failed: %', v_result;
  end if;

  if (select count(*) from public.tags where batch_id = v_batch and activation_code_hash in (repeat('a', 64), repeat('b', 64), repeat('c', 64))) <> 3 then
    raise exception 're-issue did not apply every hash';
  end if;

  if v_result::text ~ '[0-9a-f]{64}' then
    raise exception 're-issue response leaked an activation hash: %', v_result;
  end if;

  if (select code_generation from public.production_batches where id = v_batch) <> 1 then
    raise exception 'a successful re-issue must bump the batch generation';
  end if;

  select array_agg(activation_code_hash order by token) into v_before
  from public.tags where batch_id = v_batch;

  -- A request prepared against the previous generation must be refused untouched, even
  -- when its tag set is otherwise valid.
  select public.reissue_batch_codes(
    v_batch,
    0,
    jsonb_build_array(
      jsonb_build_object('tag_id', v_tag_1, 'code_hash', repeat('d', 64)),
      jsonb_build_object('tag_id', v_tag_2, 'code_hash', repeat('e', 64)),
      jsonb_build_object(
        'tag_id', (select id from public.tags where batch_id = v_batch and token = 'TXBATCHTOKEN03'),
        'code_hash', repeat('f', 64)
      )
    )
  ) into v_result;

  if (v_result ->> 'error') is distinct from 'stale_generation' then
    raise exception 'a stale generation must be refused, got %', v_result;
  end if;
  if (v_result ->> 'generation')::integer <> 1 then
    raise exception 'a stale refusal must report the current generation, got %', v_result;
  end if;

  select array_agg(activation_code_hash order by token) into v_after
  from public.tags where batch_id = v_batch;
  if v_before is distinct from v_after then
    raise exception 'a stale generation changed activation hashes';
  end if;

  -- ---------------------------------------------------------------------------
  -- 5. A payload that does not describe the eligible set is refused untouched.
  --    (Missing tag, duplicate tag id, unknown tag.)
  -- ---------------------------------------------------------------------------
  select public.reissue_batch_codes(
    v_batch,
    1,
    jsonb_build_array(
      jsonb_build_object('tag_id', v_tag_1, 'code_hash', repeat('d', 64))
    )
  ) into v_result;
  if (v_result ->> 'error') is distinct from 'changed' then
    raise exception 'a stale payload must be refused, got %', v_result;
  end if;

  select public.reissue_batch_codes(
    v_batch,
    1,
    jsonb_build_array(
      jsonb_build_object('tag_id', v_tag_1, 'code_hash', repeat('d', 64)),
      jsonb_build_object('tag_id', v_tag_1, 'code_hash', repeat('e', 64))
    )
  ) into v_result;
  if (v_result ->> 'error') is distinct from 'changed' then
    raise exception 'duplicate tag ids must be refused, got %', v_result;
  end if;

  select public.reissue_batch_codes(
    v_batch,
    1,
    jsonb_build_array(
      jsonb_build_object('tag_id', v_tag_1, 'code_hash', repeat('d', 64)),
      jsonb_build_object('tag_id', gen_random_uuid(), 'code_hash', repeat('e', 64))
    )
  ) into v_result;
  if (v_result ->> 'error') is distinct from 'changed' then
    raise exception 'an unknown tag id must be refused, got %', v_result;
  end if;

  select array_agg(activation_code_hash order by token) into v_after
  from public.tags where batch_id = v_batch;
  if v_before is distinct from v_after then
    raise exception 'a refused re-issue changed activation hashes';
  end if;

  -- ---------------------------------------------------------------------------
  -- 6. A concurrently claimed tag makes the whole batch stale, and is never written.
  -- ---------------------------------------------------------------------------
  update public.tags
  set status = 'active',
      owner_id = '00000000-0000-4000-8000-0000000000a1',
      activation_code_hash = null
  where id = v_tag_2;

  select public.reissue_batch_codes(
    v_batch,
    1,
    jsonb_build_array(
      jsonb_build_object('tag_id', v_tag_1, 'code_hash', repeat('f', 64)),
      jsonb_build_object('tag_id', v_tag_2, 'code_hash', repeat('0', 64))
    )
  ) into v_result;
  if (v_result ->> 'error') is distinct from 'changed' then
    raise exception 'a claimed tag must make the payload stale, got %', v_result;
  end if;

  if (select activation_code_hash from public.tags where id = v_tag_2) is not null then
    raise exception 're-issue resurrected a hash on a claimed tag';
  end if;

  -- The remaining unclaimed tag can still be re-issued on its own.
  select public.reissue_batch_codes(
    v_batch,
    1,
    jsonb_build_array(
      jsonb_build_object('tag_id', v_tag_1, 'code_hash', repeat('f', 64)),
      jsonb_build_object(
        'tag_id', (select id from public.tags where batch_id = v_batch and token = 'TXBATCHTOKEN03'),
        'code_hash', repeat('9', 64)
      )
    )
  ) into v_result;
  if (v_result ->> 'ok')::boolean is not true or (v_result ->> 'count')::integer <> 2 then
    raise exception 're-issuing the unclaimed remainder failed: %', v_result;
  end if;
  if (v_result ->> 'generation')::integer <> 2
     or (select code_generation from public.production_batches where id = v_batch) <> 2 then
    raise exception 'the second successful re-issue must bump the generation to 2: %', v_result;
  end if;

  -- ---------------------------------------------------------------------------
  -- 6b. A tag from another batch is never re-issued through this batch.
  -- ---------------------------------------------------------------------------
  insert into public.production_batches (id, batch_name, total_tags, created_by)
  values ('00000000-0000-4000-8000-0000000000d1', 'TX cross batch', 1, '00000000-0000-4000-8000-0000000000a1');

  insert into public.tags (id, token, status, batch_id, activation_code_hash, activation_expires_at)
  values (
    '00000000-0000-4000-8000-0000000000d2',
    'TXCROSSBATCH01',
    'unassigned',
    '00000000-0000-4000-8000-0000000000d1',
    repeat('3', 64),
    now() + interval '30 days'
  );

  select public.reissue_batch_codes(
    v_batch,
    2,
    jsonb_build_array(
      jsonb_build_object('tag_id', v_tag_1, 'code_hash', repeat('4', 64)),
      jsonb_build_object('tag_id', '00000000-0000-4000-8000-0000000000d2'::uuid, 'code_hash', repeat('5', 64))
    )
  ) into v_result;
  if (v_result ->> 'error') is distinct from 'changed' then
    raise exception 'a tag from another batch must be refused, got %', v_result;
  end if;
  if (select code_generation from public.production_batches where id = v_batch) <> 2 then
    raise exception 'a cross-batch refusal bumped the generation';
  end if;
  if (select activation_code_hash from public.tags where id = '00000000-0000-4000-8000-0000000000d2') is distinct from repeat('3', 64) then
    raise exception 'a cross-batch refusal changed the other batch';
  end if;

  -- ---------------------------------------------------------------------------
  -- 6c. Two tags cannot receive the same hash; the unique index aborts the transaction.
  -- ---------------------------------------------------------------------------
  select array_agg(activation_code_hash order by token) into v_before
  from public.tags where batch_id = v_batch;

  begin
    perform public.reissue_batch_codes(
      v_batch,
      2,
      jsonb_build_array(
        jsonb_build_object('tag_id', v_tag_1, 'code_hash', repeat('6', 64)),
        jsonb_build_object(
          'tag_id', (select id from public.tags where batch_id = v_batch and token = 'TXBATCHTOKEN03'),
          'code_hash', repeat('6', 64)
        )
      )
    );
    raise exception 'duplicate activation hashes must abort the re-issue';
  exception when unique_violation then
    null; -- expected
  end;

  select array_agg(activation_code_hash order by token) into v_after
  from public.tags where batch_id = v_batch;
  if v_before is distinct from v_after then
    raise exception 'a duplicate-hash failure left partially updated hashes';
  end if;
  if (select code_generation from public.production_batches where id = v_batch) <> 2 then
    raise exception 'a duplicate-hash failure bumped the generation';
  end if;

  -- ---------------------------------------------------------------------------
  -- 6d. A batch with no eligible tags is refused instead of re-issuing nothing.
  -- ---------------------------------------------------------------------------
  insert into public.production_batches (id, batch_name, total_tags, created_by)
  values ('00000000-0000-4000-8000-0000000000e1', 'TX no eligible', 1, '00000000-0000-4000-8000-0000000000a1');

  insert into public.tags (id, token, status, batch_id, owner_id, activation_code_hash, activation_expires_at)
  values (
    '00000000-0000-4000-8000-0000000000e2',
    'TXNOELIGIBLE01',
    'active',
    '00000000-0000-4000-8000-0000000000e1',
    '00000000-0000-4000-8000-0000000000a1',
    null,
    now() + interval '30 days'
  );

  select public.reissue_batch_codes(
    '00000000-0000-4000-8000-0000000000e1'::uuid,
    0,
    jsonb_build_array(
      jsonb_build_object('tag_id', '00000000-0000-4000-8000-0000000000e2'::uuid, 'code_hash', repeat('7', 64))
    )
  ) into v_result;
  if (v_result ->> 'error') is distinct from 'no_eligible' then
    raise exception 'a batch with no eligible tags must be refused, got %', v_result;
  end if;
  if (select code_generation from public.production_batches where id = '00000000-0000-4000-8000-0000000000e1') <> 0 then
    raise exception 'a no-eligible refusal bumped the generation';
  end if;

  -- ---------------------------------------------------------------------------
  -- 7. Expired codes are refused and never re-issued.
  -- ---------------------------------------------------------------------------
  insert into public.production_batches (id, batch_name, total_tags, created_by)
  values ('00000000-0000-4000-8000-0000000000b1', 'TX expired reissue', 1, '00000000-0000-4000-8000-0000000000a1');

  insert into public.tags (id, token, status, batch_id, activation_code_hash, activation_expires_at)
  values (
    '00000000-0000-4000-8000-0000000000b2',
    'TXEXPIREDREISSUE',
    'unassigned',
    '00000000-0000-4000-8000-0000000000b1',
    repeat('8', 64),
    now() - interval '1 day'
  );

  v_batch_expired := '00000000-0000-4000-8000-0000000000b1'::uuid;

  select public.reissue_batch_codes(
    v_batch_expired,
    0,
    jsonb_build_array(
      jsonb_build_object('tag_id', '00000000-0000-4000-8000-0000000000b2'::uuid, 'code_hash', repeat('7', 64))
    )
  ) into v_result;
  if (v_result ->> 'error') is distinct from 'expired' then
    raise exception 'expired codes must be refused, got %', v_result;
  end if;

  if (select activation_code_hash from public.tags where id = '00000000-0000-4000-8000-0000000000b2') is distinct from repeat('8', 64) then
    raise exception 'an expired batch was modified';
  end if;
  if (select activation_expires_at from public.tags where id = '00000000-0000-4000-8000-0000000000b2') > now() then
    raise exception 'expiry must never be extended silently';
  end if;
  if (select code_generation from public.production_batches where id = v_batch_expired) <> 0 then
    raise exception 'a refused re-issue must not bump the generation';
  end if;

  -- ---------------------------------------------------------------------------
  -- 8. A failure after some rows were updated rolls the entire re-issue back.
  -- ---------------------------------------------------------------------------
  insert into public.production_batches (id, batch_name, total_tags, created_by)
  values ('00000000-0000-4000-8000-0000000000c1', 'TX failing reissue', 2, '00000000-0000-4000-8000-0000000000a1');

  insert into public.tags (id, token, status, batch_id, activation_code_hash, activation_expires_at)
  values
    ('00000000-0000-4000-8000-0000000000c2', 'TXBATCHFAIL0001', 'unassigned', '00000000-0000-4000-8000-0000000000c1', repeat('1', 64), now() + interval '30 days'),
    ('00000000-0000-4000-8000-0000000000c3', 'TXBATCHFAIL0002', 'unassigned', '00000000-0000-4000-8000-0000000000c1', repeat('2', 64), now() + interval '30 days');

  v_batch_fail := '00000000-0000-4000-8000-0000000000c1'::uuid;

  begin
    perform public.reissue_batch_codes(
      v_batch_fail,
      0,
      jsonb_build_array(
        jsonb_build_object('tag_id', '00000000-0000-4000-8000-0000000000c2'::uuid, 'code_hash', repeat('a', 64)),
        jsonb_build_object('tag_id', '00000000-0000-4000-8000-0000000000c3'::uuid, 'code_hash', repeat('b', 64))
      )
    );
    raise exception 'the simulated trigger failure did not fire';
  exception when others then
    if position('simulated re-issue failure' in sqlerrm) = 0 then
      raise;
    end if;
  end;

  select array_agg(activation_code_hash order by token) into v_after
  from public.tags where batch_id = v_batch_fail;

  if v_after is distinct from array[repeat('1', 64), repeat('2', 64)]::text[] then
    raise exception 'a failed re-issue left partially updated hashes: %', v_after;
  end if;
  if (select code_generation from public.production_batches where id = v_batch_fail) <> 0 then
    raise exception 'a rolled-back re-issue must not bump the generation';
  end if;

  -- ---------------------------------------------------------------------------
  -- 9. Privileges: the RPCs are service_role-only.
  -- ---------------------------------------------------------------------------
  if exists (select 1 from pg_roles where rolname = 'anon') then
    if has_function_privilege('anon', 'public.create_production_batch(text, uuid, jsonb)', 'EXECUTE') then
      raise exception 'anon must not execute create_production_batch';
    end if;
    if has_function_privilege('anon', 'public.reissue_batch_codes(uuid, integer, jsonb)', 'EXECUTE') then
      raise exception 'anon must not execute reissue_batch_codes';
    end if;
  end if;

  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    if has_function_privilege('authenticated', 'public.create_production_batch(text, uuid, jsonb)', 'EXECUTE') then
      raise exception 'authenticated must not execute create_production_batch';
    end if;
    if has_function_privilege('authenticated', 'public.reissue_batch_codes(uuid, integer, jsonb)', 'EXECUTE') then
      raise exception 'authenticated must not execute reissue_batch_codes';
    end if;
  end if;

  if exists (select 1 from pg_roles where rolname = 'service_role') then
    if not has_function_privilege('service_role', 'public.create_production_batch(text, uuid, jsonb)', 'EXECUTE') then
      raise exception 'service_role must execute create_production_batch';
    end if;
    if not has_function_privilege('service_role', 'public.reissue_batch_codes(uuid, integer, jsonb)', 'EXECUTE') then
      raise exception 'service_role must execute reissue_batch_codes';
    end if;
  end if;

  raise notice 'batch transaction invariants passed';
end $$;

rollback;
