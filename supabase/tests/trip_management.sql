-- PackVote trip-management CRUD and lifecycle checks.
-- Run after all migrations in the Supabase SQL editor. Everything is wrapped
-- in a transaction and rolled back; it creates its own throwaway auth users.

begin;

create or replace function pg_temp.assert_test(p_condition boolean, p_message text)
returns void
language plpgsql
as $$
begin
  if p_condition is not true then
    raise exception 'FAIL: %', p_message;
  end if;
end;
$$;

do $$
declare
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
  v_trip_id uuid;
  v_rows integer;
  v_participant_token text := encode(gen_random_bytes(32), 'hex');
begin
  insert into auth.users (
    id, instance_id, email, encrypted_password, email_confirmed_at,
    created_at, updated_at, raw_user_meta_data, aud, role
  )
  values
    (v_user_a, gen_random_uuid(), 'trip-a@example.test', 'x', now(), now(), now(), '{"full_name":"Trip Organizer A"}'::jsonb, 'authenticated', 'authenticated'),
    (v_user_b, gen_random_uuid(), 'trip-b@example.test', 'x', now(), now(), now(), '{"full_name":"Trip Organizer B"}'::jsonb, 'authenticated', 'authenticated');

  -- Organizer A creates a complete trip.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_a::text, true);
  perform set_config('request.headers', '{}', true);
  set local role authenticated;

  insert into public.trips (
    organizer_id, name, description, starting_location, budget_min, budget_max,
    start_date, end_date, participant_limit, preferred_destinations,
    additional_requirements, status
  )
  values (
    v_user_a, 'Lisbon week', 'Explore Portugal together', 'London',
    600, 1500, current_date + 30, current_date + 37, 8,
    array['City break', 'Food'], 'Vegetarian-friendly options', 'draft'
  )
  returning id into v_trip_id;

  perform pg_temp.assert_test(
    (select status = 'draft' and archived_at is null from public.trips where id = v_trip_id),
    'new trip must start as an unarchived draft'
  );
  perform pg_temp.assert_test(
    (select preferred_destinations = array['City break', 'Food']::text[]
       and additional_requirements = 'Vegetarian-friendly options'
     from public.trips where id = v_trip_id),
    'extended trip fields must round-trip from the database'
  );

  -- Valid lifecycle transition.
  update public.trips set status = 'collecting' where id = v_trip_id;
  perform pg_temp.assert_test(
    (select status = 'collecting' from public.trips where id = v_trip_id),
    'draft -> collecting must be allowed'
  );

  -- Invalid transition is rejected by the database trigger.
  begin
    update public.trips set status = 'completed' where id = v_trip_id;
    raise exception 'FAIL: invalid collecting -> completed transition was accepted';
  exception
    when raise_exception then null;
  end;
  perform pg_temp.assert_test(
    (select status = 'collecting' from public.trips where id = v_trip_id),
    'invalid transition must leave the status unchanged'
  );

  -- Archive is independent from status and blocks further transitions.
  update public.trips set archived_at = now() where id = v_trip_id;
  perform pg_temp.assert_test(
    (select archived_at is not null from public.trips where id = v_trip_id),
    'organizer must be able to archive a trip'
  );

  begin
    update public.trips set status = 'analyzing' where id = v_trip_id;
    raise exception 'FAIL: archived trip status changed';
  exception
    when raise_exception then null;
  end;
  perform pg_temp.assert_test(
    (select status = 'collecting' from public.trips where id = v_trip_id),
    'archived trip must keep its status'
  );

  update public.trips set archived_at = null where id = v_trip_id;
  perform pg_temp.assert_test(
    (select archived_at is null from public.trips where id = v_trip_id),
    'organizer must be able to restore an archived trip'
  );

  -- Organizer B cannot read, update, delete, or change status on A's trip.
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_b::text, true);
  perform set_config('request.headers', '{}', true);
  set local role authenticated;

  perform pg_temp.assert_test(
    (select count(*) = 0 from public.trips where id = v_trip_id),
    'another organizer must not read the trip'
  );

  update public.trips set name = 'Stolen trip' where id = v_trip_id;
  get diagnostics v_rows = row_count;
  perform pg_temp.assert_test(v_rows = 0, 'another organizer must not edit the trip');

  delete from public.trips where id = v_trip_id;
  get diagnostics v_rows = row_count;
  perform pg_temp.assert_test(v_rows = 0, 'another organizer must not delete the trip');

  update public.trips set status = 'voting' where id = v_trip_id;
  get diagnostics v_rows = row_count;
  perform pg_temp.assert_test(v_rows = 0, 'another organizer must not change trip status');

  -- A joined participant cannot update trip configuration either.
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_a::text, true);
  set local role authenticated;
  perform public.create_invitation(
    v_trip_id, 'Alice', 'alice@example.test', v_participant_token,
    now() + interval '1 day'
  );

  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  set local role anon;
  perform pg_temp.assert_test(
    public.accept_invitation(v_participant_token) = v_trip_id,
    'valid invitation must join the participant to the trip'
  );
  perform set_config(
    'request.headers',
    jsonb_build_object('x-participant-token', v_participant_token)::text,
    true
  );

  begin
    update public.trips set name = 'Participant edit' where id = v_trip_id;
    raise exception 'FAIL: participant updated trip configuration';
  exception
    when insufficient_privilege then null;
  end;

  -- Organizer A still owns the unchanged trip and can delete it.
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_a::text, true);
  set local role authenticated;
  perform pg_temp.assert_test(
    (select name = 'Lisbon week' and status = 'collecting' and archived_at is null
     from public.trips where id = v_trip_id),
    'trip configuration must survive unauthorized writes'
  );

  delete from public.trips where id = v_trip_id;
  get diagnostics v_rows = row_count;
  perform pg_temp.assert_test(v_rows = 1, 'organizer must be able to delete their trip');
  perform pg_temp.assert_test(
    (select count(*) = 0 from public.trips where id = v_trip_id),
    'deleted trip must no longer be readable'
  );
end $$;

rollback;
