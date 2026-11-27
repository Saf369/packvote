-- PackVote row level security and server-side authorization helpers.
-- All participant access is based on a high-entropy invite token that is only
-- ever stored as a SHA-256 hash. The raw token is sent by the Next.js server in
-- the x-participant-token header; browsers never see a service-role key.

-- Returns the participant id authorized by the current request's invite token.
create or replace function public.current_participant_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_headers jsonb;
  v_token text;
  v_hash text;
  v_participant_id uuid;
begin
  begin
    v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    return null;
  end;

  v_token := nullif(btrim(coalesce(v_headers ->> 'x-participant-token', '')), '');
  if v_token is null then
    return null;
  end if;

  v_hash := encode(digest(v_token, 'sha256'), 'hex');

  select p.id into v_participant_id
  from public.participants p
  where p.access_token_hash = v_hash
    and p.status = 'joined'
  limit 1;

  return v_participant_id;
end;
$$;

create or replace function public.participant_can_access_trip(p_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1
    from public.participants p
    where p.id = public.current_participant_id()
      and p.trip_id = p_trip_id
      and p.status = 'joined'
  );
$$;

-- Organizer-only helper used when creating invitations. The trip id comes from
-- the authenticated database role, never from an untrusted client field.
create or replace function public.create_invitation(
  p_trip_id uuid,
  p_name text,
  p_email text,
  p_token text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_invitation_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.trips t
    where t.id = p_trip_id and t.organizer_id = auth.uid()
  ) then
    raise exception 'Not authorized for this trip';
  end if;

  if p_token is null or length(p_token) < 32 then
    raise exception 'Invitation token must be at least 32 characters';
  end if;

  v_hash := encode(digest(p_token, 'sha256'), 'hex');

  insert into public.invitations (trip_id, token_hash, expires_at)
  values (p_trip_id, v_hash, p_expires_at)
  returning id into v_invitation_id;

  insert into public.participants (trip_id, name, email, access_token_hash, status)
  values (p_trip_id, btrim(p_name), lower(nullif(btrim(p_email), '')), v_hash, 'invited')
  on conflict (access_token_hash) do update
    set name = excluded.name,
        email = excluded.email,
        status = 'invited',
        joined_at = null;

  return v_invitation_id;
end;
$$;

-- Exchange a valid invitation token for joined participant access.
create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_trip_id uuid;
begin
  if p_token is null or length(p_token) < 32 then
    raise exception 'Invalid invitation token';
  end if;

  v_hash := encode(digest(p_token, 'sha256'), 'hex');

  update public.participants p
  set status = 'joined', joined_at = now()
  where p.access_token_hash = v_hash
    and p.status = 'invited'
    and exists (
      select 1
      from public.invitations i
      where i.trip_id = p.trip_id
        and i.token_hash = v_hash
        and i.revoked_at is null
        and i.expires_at > now()
    )
  returning p.trip_id into v_trip_id;

  if v_trip_id is null then
    raise exception 'Invitation is invalid, expired, or already used';
  end if;

  return v_trip_id;
end;
$$;

-- Minimal metadata needed before a participant accepts an invitation.
create or replace function public.get_invitation_details(p_token text)
returns table (trip_id uuid, trip_name text)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select t.id, t.name
  from public.invitations i
  join public.trips t on t.id = i.trip_id
  where i.token_hash = encode(digest(p_token, 'sha256'), 'hex')
    and i.revoked_at is null
    and i.expires_at > now()
  limit 1;
$$;

revoke all on function public.current_participant_id() from public;
revoke all on function public.participant_can_access_trip(uuid) from public;
revoke all on function public.create_invitation(uuid, text, text, text, timestamptz) from public;
revoke all on function public.accept_invitation(text) from public;
revoke all on function public.get_invitation_details(text) from public;
revoke all on function public.set_updated_at() from public;
revoke all on function public.validate_vote_trip() from public;
revoke all on function public.handle_new_user() from public;

grant execute on function public.current_participant_id() to anon, authenticated;
grant execute on function public.participant_can_access_trip(uuid) to anon, authenticated;
grant execute on function public.accept_invitation(text) to anon, authenticated;
grant execute on function public.get_invitation_details(text) to anon, authenticated;
grant execute on function public.create_invitation(uuid, text, text, text, timestamptz) to authenticated;

grant usage on schema public to anon, authenticated;
-- Participant requests use the anon role with an invite-token header, so the
-- tables covered by participant policies also need explicit anon grants.
grant select on public.trips, public.destinations to anon;
grant select, update on public.participants to anon;
grant select, insert, update, delete on public.preferences, public.votes to anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.trips to authenticated;
grant select, insert, update, delete on public.invitations to authenticated;
grant select, insert, update, delete on public.participants to authenticated;
grant select, insert, update, delete on public.preferences to authenticated;
grant select, insert, update, delete on public.destinations to authenticated;
grant select, insert, update, delete on public.votes to authenticated;
grant select, insert, update, delete on public.ai_usage to authenticated;
revoke all on table public.prompts from anon, authenticated;

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.invitations enable row level security;
alter table public.participants enable row level security;
alter table public.preferences enable row level security;
alter table public.destinations enable row level security;
alter table public.votes enable row level security;
alter table public.prompts enable row level security;
alter table public.ai_usage enable row level security;

-- profiles: users can only read and change their own profile.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
for select to authenticated using (id = (select auth.uid()));

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
for insert to authenticated with check (id = (select auth.uid()));

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- trips: organizers own their trips; invited participants get read-only access.
drop policy if exists trips_organizer_all on public.trips;
create policy trips_organizer_all on public.trips
for all to authenticated
using (organizer_id = (select auth.uid()))
with check (organizer_id = (select auth.uid()));

drop policy if exists trips_participant_select on public.trips;
create policy trips_participant_select on public.trips
for select to anon, authenticated
using (public.participant_can_access_trip(id));

-- invitations: only the organizer can read or mutate invitation rows directly.
drop policy if exists invitations_organizer_all on public.invitations;
create policy invitations_organizer_all on public.invitations
for all to authenticated
using (
  exists (
    select 1 from public.trips t
    where t.id = trip_id and t.organizer_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.trips t
    where t.id = trip_id and t.organizer_id = (select auth.uid())
  )
);

-- participants: organizers see their trip's group; participants see themselves.
drop policy if exists participants_organizer_all on public.participants;
create policy participants_organizer_all on public.participants
for all to authenticated
using (
  exists (
    select 1 from public.trips t
    where t.id = trip_id and t.organizer_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.trips t
    where t.id = trip_id and t.organizer_id = (select auth.uid())
  )
);

drop policy if exists participants_select_self on public.participants;
create policy participants_select_self on public.participants
for select to anon, authenticated
using (id = (select public.current_participant_id()));

drop policy if exists participants_update_self on public.participants;
create policy participants_update_self on public.participants
for update to anon, authenticated
using (id = (select public.current_participant_id()))
with check (id = (select public.current_participant_id()));

-- preferences: organizers may read aggregate inputs; participants own their row.
drop policy if exists preferences_organizer_select on public.preferences;
create policy preferences_organizer_select on public.preferences
for select to authenticated
using (
  exists (
    select 1
    from public.participants p
    join public.trips t on t.id = p.trip_id
    where p.id = participant_id and t.organizer_id = (select auth.uid())
  )
);

drop policy if exists preferences_participant_all on public.preferences;
create policy preferences_participant_all on public.preferences
for all to anon, authenticated
using (participant_id = (select public.current_participant_id()))
with check (participant_id = (select public.current_participant_id()));

-- destinations: organizers manage; participants on the trip can read.
drop policy if exists destinations_organizer_all on public.destinations;
create policy destinations_organizer_all on public.destinations
for all to authenticated
using (
  exists (
    select 1 from public.trips t
    where t.id = trip_id and t.organizer_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.trips t
    where t.id = trip_id and t.organizer_id = (select auth.uid())
  )
);

drop policy if exists destinations_participant_select on public.destinations;
create policy destinations_participant_select on public.destinations
for select to anon, authenticated
using (public.participant_can_access_trip(trip_id));

-- votes: a participant can only vote for destinations in their own trip.
drop policy if exists votes_organizer_select on public.votes;
create policy votes_organizer_select on public.votes
for select to authenticated
using (
  exists (
    select 1
    from public.participants p
    join public.trips t on t.id = p.trip_id
    where p.id = participant_id and t.organizer_id = (select auth.uid())
  )
);

drop policy if exists votes_participant_all on public.votes;
create policy votes_participant_all on public.votes
for all to anon, authenticated
using (
  participant_id = (select public.current_participant_id())
  and exists (
    select 1
    from public.destinations d
    where d.id = destination_id and public.participant_can_access_trip(d.trip_id)
  )
)
with check (
  participant_id = (select public.current_participant_id())
  and exists (
    select 1
    from public.destinations d
    where d.id = destination_id and public.participant_can_access_trip(d.trip_id)
  )
);

-- prompts and ai_usage are server-owned. Prompt templates have no client policy.
drop policy if exists ai_usage_organizer_select on public.ai_usage;
create policy ai_usage_organizer_select on public.ai_usage
for select to authenticated
using (
  exists (
    select 1 from public.trips t
    where t.id = trip_id and t.organizer_id = (select auth.uid())
  )
);

drop policy if exists ai_usage_organizer_insert on public.ai_usage;
create policy ai_usage_organizer_insert on public.ai_usage
for insert to authenticated
with check (
  exists (
    select 1 from public.trips t
    where t.id = trip_id and t.organizer_id = (select auth.uid())
  )
);

drop policy if exists ai_usage_organizer_update on public.ai_usage;
create policy ai_usage_organizer_update on public.ai_usage
for update to authenticated
using (
  exists (
    select 1 from public.trips t
    where t.id = trip_id and t.organizer_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.trips t
    where t.id = trip_id and t.organizer_id = (select auth.uid())
  )
);
