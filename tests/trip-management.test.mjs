import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

test("trip migration adds real management fields and lifecycle validation", () => {
  const migration = read("supabase/migrations/0003_trip_management.sql");

  for (const field of [
    "preferred_destinations",
    "additional_requirements",
    "archived_at",
  ]) {
    assert.match(migration, new RegExp(`add column if not exists ${field}`));
  }

  for (const status of [
    "draft",
    "collecting",
    "analyzing",
    "recommendations_ready",
    "voting",
    "completed",
    "cancelled",
  ]) {
    assert.match(migration, new RegExp(`'${status}'`));
  }

  assert.match(
    migration,
    /create or replace function public\.is_valid_trip_status_transition/,
  );
  assert.match(
    migration,
    /create trigger validate_trip_status_transition/,
  );
  assert.match(migration, /Unarchive this trip before changing its status/);
  assert.match(migration, /trips_archived_at_idx/);
});

test("server transition map matches the lifecycle and blocks invalid jumps", () => {
  const source = read("src/lib/trips/status.ts");
  assert.match(source, /draft: \["collecting", "cancelled"\]/);
  assert.match(source, /completed: \[\]/);
  assert.match(source, /cancelled: \[\]/);
  assert.doesNotMatch(source, /draft: \[[^\]]*"voting"/);
});

test("trip actions implement full CRUD with organizer checks and revalidation", () => {
  const actions = read("src/app/actions/trips.ts");

  for (const action of [
    "createTripAction",
    "updateTripAction",
    "deleteTripAction",
    "archiveTripAction",
    "unarchiveTripAction",
    "changeTripStatusAction",
  ]) {
    assert.match(actions, new RegExp(`export async function ${action}`));
  }

  assert.match(actions, /requireUser\(\)/);
  assert.match(actions, /requireOrganizerTrip\(/);
  assert.match(actions, /canTransitionTripStatus\(/);
  assert.match(actions, /revalidatePath\("\/dashboard"\)/);
  assert.match(actions, /redirect\(`\/trips\/\$\{data\.id\}`\)/);
  assert.match(actions, /\.eq\("organizer_id", user\.id\)/);
});

test("trip validation covers dates, budgets, categories, and useful errors", () => {
  const validation = read("src/lib/trips/validation.ts");

  assert.match(validation, /createTripSchema/);
  assert.match(validation, /updateTripSchema/);
  assert.match(validation, /The maximum budget must be at least the minimum budget/);
  assert.match(validation, /The end date must be on or after the start date/);
  assert.match(validation, /Choose a real calendar date/);
  assert.match(validation, /Choose at least one destination category/);
  assert.match(validation, /TRIP_CATEGORIES/);
});

test("dashboard and details render Supabase-backed data", () => {
  const dashboard = read("src/app/(dashboard)/dashboard/page.tsx");
  for (const label of [
    "Total trips",
    "Active trips",
    "Total participants",
    "Pending survey responses",
    "Completed surveys",
    "Recent trips",
  ]) {
    assert.match(dashboard, new RegExp(label));
  }
  assert.match(dashboard, /getDashboardData\(\)/);

  const details = read("src/app/(dashboard)/trips/[tripId]/page.tsx");
  assert.match(details, /getTripDetails\(tripId\)/);
  assert.match(details, /Trip overview/);
  assert.match(details, /Budget/);
  assert.match(details, /Dates/);
  assert.match(details, /Organizer/);
  assert.match(details, /Participants and surveys/);
  assert.match(details, /Decision progress/);
  assert.match(details, /tripId === "preview"/);
});

test("SQL trip permission script exercises CRUD and authorization", () => {
  const sql = read("supabase/tests/trip_management.sql");
  for (const assertion of [
    "new trip must start as an unarchived draft",
    "draft -> collecting must be allowed",
    "invalid transition must leave the status unchanged",
    "another organizer must not edit the trip",
    "another organizer must not delete the trip",
    "another organizer must not change trip status",
    "participant updated trip configuration",
    "organizer must be able to delete their trip",
  ]) {
    assert.match(sql, new RegExp(assertion.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});
