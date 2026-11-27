-- PackVote trip management fields and lifecycle validation.
-- Apply after 0001_initial_schema.sql and 0002_rls_policies.sql.

alter table public.trips
  add column if not exists preferred_destinations text[] not null default '{}',
  add column if not exists additional_requirements text not null default '',
  add column if not exists archived_at timestamptz;

-- Older planning-era rows map to the first active collecting stage.
update public.trips
set status = 'collecting'
where status = 'planning';

alter table public.trips
  drop constraint if exists trips_status_check;

alter table public.trips
  add constraint trips_status_check
  check (
    status in (
      'draft',
      'collecting',
      'analyzing',
      'recommendations_ready',
      'voting',
      'completed',
      'cancelled'
    )
  );

alter table public.trips
  drop constraint if exists trips_preferred_destinations_check;

alter table public.trips
  add constraint trips_preferred_destinations_check
  check (
    cardinality(preferred_destinations) <= 20
    and array_position(preferred_destinations, null) is null
  );

create index if not exists trips_archived_at_idx on public.trips (archived_at);

-- Pure transition table. Keeping it in SQL means the database enforces the
-- same lifecycle that the server actions advertise in the UI.
create or replace function public.is_valid_trip_status_transition(
  p_from text,
  p_to text
)
returns boolean
language sql
immutable
set search_path = public
as $$
  select
    p_from = p_to
    or (p_from, p_to) in (
      ('draft', 'collecting'),
      ('draft', 'cancelled'),
      ('collecting', 'analyzing'),
      ('collecting', 'cancelled'),
      ('analyzing', 'recommendations_ready'),
      ('analyzing', 'collecting'),
      ('analyzing', 'cancelled'),
      ('recommendations_ready', 'voting'),
      ('recommendations_ready', 'analyzing'),
      ('recommendations_ready', 'cancelled'),
      ('voting', 'completed'),
      ('voting', 'recommendations_ready'),
      ('voting', 'cancelled')
    );
$$;

create or replace function public.validate_trip_status_transition()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    if old.archived_at is not null then
      raise exception 'Unarchive this trip before changing its status';
    end if;

    if not public.is_valid_trip_status_transition(old.status, new.status) then
      raise exception 'Invalid trip status transition: % -> %', old.status, new.status;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists validate_trip_status_transition on public.trips;
create trigger validate_trip_status_transition
before update on public.trips
for each row execute function public.validate_trip_status_transition();

revoke all on function public.is_valid_trip_status_transition(text, text) from public;
revoke all on function public.validate_trip_status_transition() from public;
grant execute on function public.is_valid_trip_status_transition(text, text) to authenticated;
