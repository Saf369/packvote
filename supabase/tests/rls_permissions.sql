-- PackVote RLS permission checks.
-- Run this file in the Supabase SQL editor after applying both migrations.
-- Everything is wrapped in a transaction and rolled back; it creates its own
-- throwaway auth users, trips, invitations, and votes.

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
  v_trip_a uuid;
  v_trip_b uuid;
  v_destination_a uuid;
  v_destination_b uuid;
  v_token_a text := encode(gen_random_bytes(32), 'hex');
  v_token_b text := encode(gen_random_bytes(32), 'hex');
begin
  insert into auth.users (
    id, instance_id, email, encrypted_password, email_confirmed_at,
    created_at, updated_at, raw_user_meta_data, aud, role
  )
  values
    (v_user_a, gen_random_uuid(), 'rls-a@example.test', 'x', now(), now(), now(), '{"full_name":"RLS Organizer A"}'::jsonb, 'authenticated', 'authenticated'),
    (v_user_b, gen_random_uuid(), 'rls-b@example.test', 'x', now(), now(), now(), '{"full_name":"RLS Organizer B"}'::jsonb, 'authenticated', 'authenticated');

  -- Anonymous callers see no user data.
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.headers', '{}', true);
  set local role anon;
  perform pg_temp.assert_test(
    (select count(*) = 0 from public.profiles),
    'anonymous role must not read profiles'
  );
  perform pg_temp.assert_test(
    (select count(*) = 0 from public.trips),
    'anonymous role must not read trips'
  );

  -- Organizer A cannot create a trip owned by organizer B.
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_a::text, true);
  perform set_config('request.headers', '{}', true);
  set local role authenticated;
  begin
    insert into public.trips (organizer_id, name) values (v_user_b, 'Forged organizer');
    raise exception 'FAIL: client-supplied organizer id was accepted';
  exception
    when insufficient_privilege then null;
  end;

  insert into public.trips (organizer_id, name) values (v_user_a, 'Lisbon trip')
  returning id into v_trip_a;

  insert into public.destinations (trip_id, name)
  values (v_trip_a, 'Porto') returning id into v_destination_a;

  perform public.create_invitation(v_trip_a, 'Alice', 'alice@example.test', v_token_a, now() + interval '1 day');
  perform public.create_invitation(v_trip_a, 'Bob', 'bob@example.test', v_token_b, now() + interval '1 day');

  -- Organizer B cannot see organizer A's trip.
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_b::text, true);
  perform set_config('request.headers', '{}', true);
  set local role authenticated;
  perform pg_temp.assert_test(
    (select count(*) = 0 from public.trips where id = v_trip_a),
    'organizer B must not read organizer A trip'
  );

  insert into public.trips (organizer_id, name) values (v_user_b, 'Oslo trip')
  returning id into v_trip_b;
  insert into public.destinations (trip_id, name)
  values (v_trip_b, 'Bergen') returning id into v_destination_b;

  -- Accept Alice's invitation and send her token as PostgREST does.
  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  set local role anon;
  perform pg_temp.assert_test(
    public.accept_invitation(v_token_a) = v_trip_a,
    'valid invitation must return its trip id'
  );
  perform set_config('request.headers', jsonb_build_object('x-participant-token', v_token_a)::text, true);

  perform pg_temp.assert_test(
    (select public.current_participant_id() is not null),
    'valid participant token must resolve to a participant'
  );
  perform pg_temp.assert_test(
    (select count(*) = 1 from public.trips where id = v_trip_a),
    'participant must read only the authorized trip'
  );
  perform pg_temp.assert_test(
    (select count(*) = 0 from public.profiles),
    'participant token must not grant access to profiles'
  );
  perform pg_temp.assert_test(
    (select count(*) = 0 from public.trips where id = v_trip_b),
    'participant must not read another trip'
  );

  -- Alice cannot edit Bob's preference row.
  begin
    insert into public.preferences (participant_id, budget)
    select p.id, 100
    from public.participants p
    where p.access_token_hash = encode(digest(v_token_b, 'sha256'), 'hex');
    raise exception 'FAIL: participant wrote another participant preferences';
  exception
    when insufficient_privilege then null;
  end;

  insert into public.preferences (participant_id, budget)
  values ((select public.current_participant_id()), 1500);
  perform pg_temp.assert_test(
    (select count(*) = 1 from public.preferences),
    'participant must read and write own preferences'
  );

  -- Alice cannot vote for a destination in another trip.
  begin
    insert into public.votes (participant_id, destination_id, rank)
    values ((select public.current_participant_id()), v_destination_b, 1);
    raise exception 'FAIL: participant voted outside authorized trip';
  exception
    when insufficient_privilege or check_violation then null;
  end;

  insert into public.votes (participant_id, destination_id, rank)
  values ((select public.current_participant_id()), v_destination_a, 1);
  perform pg_temp.assert_test(
    (select count(*) = 1 from public.votes),
    'participant must read and write own vote'
  );

  -- Revoking the invitation immediately removes participant access.
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_a::text, true);
  set local role authenticated;
  update public.invitations
  set revoked_at = now()
  where token_hash = encode(digest(v_token_a, 'sha256'), 'hex');

  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  set local role anon;
  perform pg_temp.assert_test(
    (select public.current_participant_id() is null),
    'revoked participant token must no longer authorize access'
  );
  perform pg_temp.assert_test(
    (select count(*) = 0 from public.trips where id = v_trip_a),
    'revoked participant token must not read trip data'
  );
end $$;

rollback;
