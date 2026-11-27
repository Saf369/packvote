-- PackVote initial database schema.
-- Run with the Supabase SQL editor or `supabase db push`.

create extension if not exists pgcrypto with schema extensions;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  email text not null unique check (email = btrim(email) and char_length(email) <= 320),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  description text not null default '',
  starting_location text not null default '',
  budget_min numeric(12, 2) not null default 0 check (budget_min >= 0),
  budget_max numeric(12, 2) not null default 0 check (budget_max >= budget_min),
  start_date date,
  end_date date,
  participant_limit integer not null default 10 check (participant_limit between 1 and 200),
  status text not null default 'draft'
    check (status in ('draft', 'planning', 'voting', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_date_order check (
    (start_date is null and end_date is null) or (end_date >= start_date)
  )
);

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  token_hash text not null unique check (char_length(token_hash) = 64),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint invitations_expiry check (expires_at > created_at),
  constraint invitations_revocation check (revoked_at is null or revoked_at >= created_at)
);

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  email text check (email is null or (email = btrim(email) and char_length(email) <= 320)),
  access_token_hash text not null unique check (char_length(access_token_hash) = 64),
  status text not null default 'invited' check (status in ('invited', 'joined', 'declined')),
  joined_at timestamptz,
  constraint participants_joined_at check (
    (status = 'joined' and joined_at is not null) or
    (status <> 'joined' and joined_at is null)
  ),
  constraint participants_trip_email unique (trip_id, email)
);

create table if not exists public.preferences (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null unique references public.participants (id) on delete cascade,
  budget numeric(12, 2) not null default 0 check (budget >= 0),
  available_from date,
  available_to date,
  preferred_destinations text[] not null default '{}',
  interests text[] not null default '{}',
  accommodation_preferences text[] not null default '{}',
  food_preferences text[] not null default '{}',
  additional_requirements text not null default '',
  updated_at timestamptz not null default now(),
  constraint preferences_date_order check (
    (available_from is null and available_to is null) or
    (available_to >= available_from)
  ),
  constraint preferences_array_limits check (
    cardinality(preferred_destinations) <= 30 and
    cardinality(interests) <= 30 and
    cardinality(accommodation_preferences) <= 30 and
    cardinality(food_preferences) <= 30
  )
);

create table if not exists public.destinations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  description text not null default '',
  estimated_budget numeric(12, 2) not null default 0 check (estimated_budget >= 0),
  compatibility_score numeric(5, 2) not null default 0
    check (compatibility_score between 0 and 100),
  activities text[] not null default '{}',
  pros text[] not null default '{}',
  cons text[] not null default '{}',
  source_notes text not null default '',
  status text not null default 'suggested'
    check (status in ('suggested', 'shortlisted', 'selected', 'rejected')),
  created_at timestamptz not null default now(),
  constraint destinations_array_limits check (
    cardinality(activities) <= 50 and
    cardinality(pros) <= 30 and
    cardinality(cons) <= 30
  )
);

create table if not exists public.votes (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants (id) on delete cascade,
  destination_id uuid not null references public.destinations (id) on delete cascade,
  rank integer not null check (rank between 1 and 100),
  created_at timestamptz not null default now(),
  constraint votes_unique_participant_destination unique (participant_id, destination_id),
  constraint votes_unique_participant_rank unique (participant_id, rank)
);

create table if not exists public.prompts (
  id uuid primary key default gen_random_uuid(),
  prompt_name text not null check (char_length(btrim(prompt_name)) between 1 and 120),
  version integer not null check (version > 0),
  prompt_template text not null check (char_length(btrim(prompt_template)) > 0),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  constraint prompts_name_version unique (prompt_name, version)
);

create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  provider text not null check (char_length(btrim(provider)) between 1 and 80),
  model text not null check (char_length(btrim(model)) between 1 and 120),
  prompt_version integer not null check (prompt_version > 0),
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  estimated_cost numeric(12, 6) not null default 0 check (estimated_cost >= 0),
  latency_ms integer not null default 0 check (latency_ms >= 0),
  status text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  error_message text,
  created_at timestamptz not null default now(),
  constraint ai_usage_error_message check (
    (status = 'failed' and error_message is not null) or
    (status <> 'failed' and error_message is null)
  )
);

create index if not exists trips_organizer_id_idx on public.trips (organizer_id);
create index if not exists trips_status_idx on public.trips (status);
create index if not exists invitations_trip_id_idx on public.invitations (trip_id);
create index if not exists invitations_expires_at_idx on public.invitations (expires_at);
create index if not exists participants_trip_id_idx on public.participants (trip_id);
create index if not exists participants_status_idx on public.participants (status);
create index if not exists destinations_trip_id_idx on public.destinations (trip_id);
create index if not exists destinations_trip_status_idx on public.destinations (trip_id, status);
create index if not exists votes_participant_id_idx on public.votes (participant_id);
create index if not exists votes_destination_id_idx on public.votes (destination_id);
create index if not exists prompts_active_idx on public.prompts (active) where active;
create index if not exists ai_usage_trip_created_idx on public.ai_usage (trip_id, created_at desc);
create index if not exists ai_usage_status_idx on public.ai_usage (status);

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_trips_updated_at on public.trips;
create trigger set_trips_updated_at
before update on public.trips
for each row execute function public.set_updated_at();

drop trigger if exists set_preferences_updated_at on public.preferences;
create trigger set_preferences_updated_at
before update on public.preferences
for each row execute function public.set_updated_at();

drop trigger if exists set_destinations_updated_at on public.destinations;
create trigger set_destinations_updated_at
before update on public.destinations
for each row execute function public.set_updated_at();

create or replace function public.validate_vote_trip()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  participant_trip uuid;
  destination_trip uuid;
begin
  select trip_id into participant_trip from public.participants where id = new.participant_id;
  select trip_id into destination_trip from public.destinations where id = new.destination_id;

  if participant_trip is distinct from destination_trip then
    raise exception 'Participant and destination must belong to the same trip';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_vote_trip on public.votes;
create trigger validate_vote_trip
before insert or update on public.votes
for each row execute function public.validate_vote_trip();

-- Profiles are created from Auth users, so profile creation never depends on
-- a client-supplied user id.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    lower(new.email),
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do update
    set full_name = excluded.full_name,
        email = excluded.email,
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
