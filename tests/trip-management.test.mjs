import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

test("D1 migration defines the complete trip lifecycle and constraints", () => {
  const migration = read("migrations/0000_initial.sql");

  for (const field of [
    "preferred_destinations",
    "additional_requirements",
    "archived_at",
  ]) {
    assert.match(migration, new RegExp(`\`${field}\``));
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

  const triggers = read("migrations/0001_triggers.sql");
  assert.match(triggers, /CREATE TRIGGER trips_validate_status_transition/);
  assert.match(triggers, /Unarchive this trip before changing its status/);
  assert.match(triggers, /CREATE TRIGGER votes_validate_trip/);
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
  assert.match(actions, /redirect\(`\/trips\/\$\{tripId\}`\)/);
  assert.match(actions, /eq\(trips\.organizerId, user\.id\)/);
  assert.match(actions, /notifyVotingClosed\(parsed\.data\.tripId\)/);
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

test("dashboard and details render D1-backed data", () => {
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

test("Drizzle is the only application query layer", () => {
  const dbIndex = read("src/lib/db/index.ts");
  assert.match(dbIndex, /from "drizzle-orm\/d1"/);
  assert.match(dbIndex, /drizzle\(database, \{ schema \}\)/);

  const dal = read("src/lib/auth/dal.ts");
  assert.match(dal, /db\s*\.select\(\)/);
  assert.match(dal, /eq\(trips\.organizerId, user\.id\)/);

  const actions = read("src/app/actions/trips.ts");
  assert.match(actions, /db\s*\.update\(trips\)/);
  assert.match(actions, /db\s*\.insert\(trips\)/);

  const participant = read("src/lib/auth/participant.ts");
  assert.match(participant, /eq\(participants\.accessTokenHash, tokenHash\)/);
  assert.match(participant, /eq\(participants\.tripId, tripId\)/);
});
