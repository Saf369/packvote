import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import Database from "better-sqlite3";

import {
  parsePreferenceFormData,
  preferenceDraftSchema,
  preferenceSubmissionSchema,
  toPreferenceFieldErrors,
} from "../src/lib/preferences/validation.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

function createDatabase() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(read("migrations/0000_initial.sql"));
  db.exec(read("migrations/0001_triggers.sql"));
  db.exec(read("migrations/0002_preferences_collection.sql"));
  return db;
}

function insertProfile(db, id, email) {
  db.prepare(
    `INSERT INTO profiles (id, full_name, email, password_hash) VALUES (?, ?, ?, ?)`,
  ).run(id, "Test User", email, "pbkdf2-sha256$210000$c2FsdA$hash");
}

function insertTrip(db, id, organizerId, overrides = {}) {
  db.prepare(
    `INSERT INTO trips (id, organizer_id, name, budget_min, budget_max, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    organizerId,
    overrides.name ?? "Test trip",
    overrides.budgetMin ?? 100,
    overrides.budgetMax ?? 500,
    overrides.status ?? "collecting",
  );
}

function insertParticipant(db, id, tripId, name, tokenHash) {
  db.prepare(
    `INSERT INTO participants (id, trip_id, name, access_token_hash, status, joined_at)
     VALUES (?, ?, ?, ?, 'joined', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`,
  ).run(id, tripId, name, tokenHash);
}

function insertPreference(db, id, participantId, overrides = {}) {
  db.prepare(
    `INSERT INTO preferences (
       id, participant_id, budget, available_from, available_to,
       preferred_destinations, interests, accommodation_preferences,
       food_preferences, transportation_preferences, special_requirements,
       additional_comments, status, submitted_at
     ) VALUES (
       @id, @participantId, @budget, @availableFrom, @availableTo,
       @preferredDestinations, @interests, @accommodationPreferences,
       @foodPreferences, @transportationPreferences, @specialRequirements,
       @additionalComments, @status, @submittedAt
     )`,
  ).run({
    id,
    participantId,
    budget: overrides.budget ?? 120,
    availableFrom: overrides.availableFrom ?? "2026-06-01",
    availableTo: overrides.availableTo ?? "2026-06-10",
    preferredDestinations: JSON.stringify(overrides.preferredDestinations ?? ["City break"]),
    interests: JSON.stringify(overrides.interests ?? ["Food and drink"]),
    accommodationPreferences: JSON.stringify(overrides.accommodationPreferences ?? ["Boutique hotel"]),
    foodPreferences: JSON.stringify(overrides.foodPreferences ?? ["Vegetarian"]),
    transportationPreferences: JSON.stringify(overrides.transportationPreferences ?? ["Train"]),
    specialRequirements: overrides.specialRequirements ?? "",
    additionalComments: overrides.additionalComments ?? "",
    status: overrides.status ?? "draft",
    submittedAt: overrides.submittedAt ?? null,
  });
}

function expectThrows(fn, pattern) {
  assert.throws(fn, (error) => {
    assert.match(error.message, pattern);
    return true;
  });
}

function validAnswers(overrides = {}) {
  return {
    name: "Alex Rivera",
    budget: "1200",
    availableFrom: "2026-06-01",
    availableTo: "2026-06-10",
    preferredDestinations: ["City break"],
    interests: ["Food and drink"],
    accommodationPreferences: ["Boutique hotel"],
    foodPreferences: ["Vegetarian"],
    transportationPreferences: ["Train"],
    specialRequirements: "",
    additionalComments: "",
    ...overrides,
  };
}

test("draft schema allows incomplete surveys while submission requires core answers", () => {
  const incomplete = validAnswers({
    name: "",
    budget: "",
    availableFrom: "",
    availableTo: "",
    preferredDestinations: [],
    interests: [],
    accommodationPreferences: [],
    foodPreferences: [],
    transportationPreferences: [],
  });

  assert.equal(preferenceDraftSchema.safeParse(incomplete).success, true);
  const submitted = preferenceSubmissionSchema.safeParse(incomplete);
  assert.equal(submitted.success, false);
  const errors = toPreferenceFieldErrors(submitted.error);
  for (const field of [
    "name",
    "budget",
    "availableFrom",
    "availableTo",
    "preferredDestinations",
    "interests",
    "accommodationPreferences",
    "foodPreferences",
    "transportationPreferences",
  ]) {
    assert.ok(errors[field]?.length, `${field} should report an error`);
  }
});

test("budget, date format, date order, and option lists are validated", () => {
  for (const budget of ["-5", "12.345", "200000000", "abc"]) {
    assert.equal(
      preferenceSubmissionSchema.safeParse(validAnswers({ budget })).success,
      false,
      `${budget} should be rejected`,
    );
  }
  assert.equal(
    preferenceSubmissionSchema.safeParse(
      validAnswers({ availableFrom: "2026-02-30" }),
    ).success,
    false,
  );
  assert.equal(
    preferenceDraftSchema.safeParse(
      validAnswers({ availableFrom: "2026-06-10", availableTo: "2026-06-01" }),
    ).success,
    false,
  );
  assert.equal(
    preferenceSubmissionSchema.safeParse(
      validAnswers({ interests: ["Made-up interest"] }),
    ).success,
    false,
  );
  assert.equal(preferenceSubmissionSchema.safeParse(validAnswers()).success, true);
});

test("form data parsing collects repeated checkbox values", () => {
  const formData = new FormData();
  formData.set("name", "Alex Rivera");
  formData.set("budget", "900");
  formData.set("availableFrom", "2026-07-01");
  formData.set("availableTo", "2026-07-12");
  formData.append("preferredDestinations", "Islands");
  formData.append("preferredDestinations", "Beach coast");
  formData.append("interests", "Photography");

  const parsed = parsePreferenceFormData(formData);
  assert.deepEqual(parsed.preferredDestinations, ["Islands", "Beach coast"]);
  assert.deepEqual(parsed.interests, ["Photography"]);
  assert.deepEqual(parsed.transportationPreferences, []);
  assert.equal(preferenceDraftSchema.safeParse(parsed).success, true);
});

test("preference rows default to drafts and enforce submission state", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");
  insertParticipant(db, "participant-1", "trip-1", "Alex", "a".repeat(64));

  db.prepare(
    `INSERT INTO preferences (id, participant_id) VALUES (?, ?)`,
  ).run("preference-1", "participant-1");

  const row = db
    .prepare("SELECT * FROM preferences WHERE id = ?")
    .get("preference-1");
  assert.equal(row.status, "draft");
  assert.equal(row.submitted_at, null);
  assert.equal(row.transportation_preferences, "[]");
  assert.equal(row.special_requirements, "");
  assert.equal(row.additional_comments, "");

  expectThrows(
    () =>
      insertPreference(db, "preference-2", "participant-1", {
        status: "submitted",
        submittedAt: null,
      }),
    /Invalid preference submission state/,
  );
  expectThrows(
    () =>
      db
        .prepare("UPDATE preferences SET status = ? WHERE id = ?")
        .run("invalid", "preference-1"),
    /Invalid preference status/,
  );

  db.close();
});

test("closing collection blocks writes until the organizer reopens it", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");
  insertParticipant(db, "participant-1", "trip-1", "Alex", "a".repeat(64));
  insertPreference(db, "preference-1", "participant-1");

  const now = new Date().toISOString();
  db.prepare("UPDATE trips SET preferences_closed_at = ? WHERE id = ?").run(now, "trip-1");

  expectThrows(
    () =>
      db
        .prepare("UPDATE preferences SET budget = ? WHERE id = ?")
        .run(999, "preference-1"),
    /Preference collection is closed/,
  );
  expectThrows(
    () => insertPreference(db, "preference-2", "participant-1"),
    /Preference collection is closed/,
  );

  db.prepare("UPDATE trips SET preferences_closed_at = NULL WHERE id = ?").run("trip-1");
  db.prepare("UPDATE preferences SET budget = ? WHERE id = ?").run(999, "preference-1");
  db.prepare(
    "UPDATE preferences SET status = ?, submitted_at = ? WHERE id = ?",
  ).run("submitted", now, "preference-1");

  const updated = db
    .prepare("SELECT budget, status, submitted_at FROM preferences WHERE id = ?")
    .get("preference-1");
  assert.equal(updated.budget, 999);
  assert.equal(updated.status, "submitted");
  assert.ok(updated.submitted_at);

  db.prepare("UPDATE trips SET archived_at = ? WHERE id = ?").run(now, "trip-1");
  expectThrows(
    () =>
      db
        .prepare("UPDATE trips SET preferences_closed_at = ? WHERE id = ?")
        .run(now, "trip-1"),
    /Unarchive this trip before changing preference collection/,
  );

  db.close();
});

test("concurrent submissions cannot create duplicate preference rows", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");
  insertParticipant(db, "participant-1", "trip-1", "Alex", "a".repeat(64));
  insertPreference(db, "preference-1", "participant-1");

  const now = new Date().toISOString();
  for (const budget of [100, 200]) {
    db.prepare(
      `INSERT INTO preferences (id, participant_id, budget, status, submitted_at)
       VALUES (?, ?, ?, 'submitted', ?)
       ON CONFLICT(participant_id) DO UPDATE SET
         budget = excluded.budget,
         status = excluded.status,
         submitted_at = excluded.submitted_at`,
    ).run(`preference-${budget}`, "participant-1", budget, now);
  }

  const rows = db
    .prepare("SELECT id, budget, status FROM preferences WHERE participant_id = ?")
    .all("participant-1");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].budget, 200);
  assert.equal(rows[0].status, "submitted");

  db.close();
});

test("server actions authorize by cookie and realtime payloads stay aggregate-only", () => {
  const actions = read("src/app/actions/preferences.ts");
  assert.match(actions, /requireParticipantContext\(tripId\)/);
  assert.match(actions, /onConflictDoUpdate/);
  assert.match(actions, /eq\(participants\.tripId, tripId\)/);
  assert.doesNotMatch(actions, /formData\.get\("participantId"\)/);
  assert.match(actions, /requireOrganizerTrip\(tripId\)/);

  const realtime = read("src/lib/realtime/trip-room.ts");
  assert.match(realtime, /notifyPreferencesProgress/);
  assert.match(realtime, /preferences_progress/);
  const preferenceBroadcasts = realtime.slice(
    realtime.indexOf("/** Broadcast only aggregate"),
    realtime.indexOf("export const notifyVoteCast"),
  );
  assert.doesNotMatch(preferenceBroadcasts, /participantId/);
  assert.doesNotMatch(preferenceBroadcasts, /budget|availableFrom|preferredDestinations/);

  const dashboard = read("src/lib/auth/dal.ts");
  assert.match(dashboard, /eq\(participants\.status, "joined"\)/);
  assert.match(dashboard, /row\.status === "submitted"/);
});
