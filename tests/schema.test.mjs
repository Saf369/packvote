import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import Database from "better-sqlite3";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

function createDatabase() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(read("migrations/0000_initial.sql"));
  db.exec(read("migrations/0001_triggers.sql"));
  db.exec(read("migrations/0002_preferences_collection.sql"));
  db.exec(read("migrations/0003_recommendation_engine.sql"));
  db.exec(read("migrations/0004_shortlist_publishing.sql"));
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
    overrides.status ?? "draft",
  );
}

function insertParticipant(db, id, tripId, name, tokenHash) {
  db.prepare(
    `INSERT INTO participants (id, trip_id, name, access_token_hash, status, joined_at)
     VALUES (?, ?, ?, ?, 'joined', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`,
  ).run(id, tripId, name, tokenHash);
}

function expectThrows(fn, pattern) {
  assert.throws(fn, (error) => {
    assert.match(error.message, pattern);
    return true;
  });
}

test("D1 migrations apply cleanly and define the full relational schema", () => {
  const db = createDatabase();
  const objects = db
    .prepare("SELECT type, name FROM sqlite_master ORDER BY type, name")
    .all();

  for (const table of [
    "profiles",
    "sessions",
    "password_reset_tokens",
    "trips",
    "invitations",
    "participants",
    "preferences",
    "destinations",
    "votes",
    "prompts",
    "ai_usage",
  ]) {
    assert.ok(
      objects.some((object) => object.type === "table" && object.name === table),
      `${table} table is missing`,
    );
  }

  const foreignKeys = db
    .prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table'")
    .get().count;
  assert.ok(foreignKeys >= 11);

  const triggers = objects.filter((object) => object.type === "trigger").map((object) => object.name);
  for (const trigger of [
    "profiles_set_updated_at",
    "trips_set_updated_at",
    "preferences_set_updated_at",
    "destinations_set_updated_at",
    "trips_validate_status_transition",
    "trips_validate_shortlist_state_insert",
    "trips_validate_shortlist_state_update",
    "destinations_validate_shortlist_state_insert",
    "destinations_validate_shortlist_state_update",
    "votes_validate_trip",
  ]) {
    assert.ok(triggers.includes(trigger), `${trigger} is missing`);
  }

  const migration = read("migrations/0000_initial.sql");
  assert.match(migration, /FOREIGN KEY \(`organizer_id`\) REFERENCES `profiles`/);
  assert.match(migration, /FOREIGN KEY \(`trip_id`\) REFERENCES `trips`/);
  assert.match(migration, /CONSTRAINT "trips_status_valid" CHECK/);
  assert.ok((migration.match(/CREATE INDEX/g) ?? []).length >= 15);

  db.close();
});

test("organizer, participant, and invitation records preserve relationships", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");
  insertParticipant(db, "participant-1", "trip-1", "Alex", "a".repeat(64));

  db.prepare(
    `INSERT INTO invitations (id, trip_id, token_hash, expires_at)
     VALUES (?, ?, ?, ?)`,
  ).run("invite-1", "trip-1", "b".repeat(64), "2099-01-01T00:00:00.000Z");

  const joined = db
    .prepare(
      `SELECT t.name, p.name AS participant_name, i.token_hash
       FROM trips t
       JOIN participants p ON p.trip_id = t.id
       JOIN invitations i ON i.trip_id = t.id
       WHERE t.id = ?`,
    )
    .get("trip-1");
  assert.equal(joined.name, "Test trip");
  assert.equal(joined.participant_name, "Alex");
  assert.equal(joined.token_hash, "b".repeat(64));

  db.prepare("DELETE FROM trips WHERE id = ?").run("trip-1");
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM participants").get().count, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM invitations").get().count, 0);

  db.close();
});

test("check and unique constraints reject invalid permanent records", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");

  expectThrows(
    () => insertTrip(db, "trip-2", "organizer-1", { budgetMin: 900, budgetMax: 100 }),
    /CHECK constraint failed: trips_budget_max/,
  );
  expectThrows(
    () => insertTrip(db, "trip-3", "organizer-1", { name: "  " }),
    /CHECK constraint failed: trips_name_length/,
  );
  expectThrows(
    () => db.prepare("INSERT INTO profiles (id, full_name, email, password_hash) VALUES (?, ?, ?, ?)")
      .run("organizer-2", "Other", "organizer@example.com", "hash"),
    /UNIQUE constraint failed: profiles.email/,
  );

  db.close();
});

test("triggers update timestamps, guard lifecycle transitions, and validate votes", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");
  insertParticipant(db, "participant-1", "trip-1", "Alex", "a".repeat(64));

  const before = db.prepare("SELECT updated_at FROM trips WHERE id = ?").get("trip-1").updated_at;
  db.prepare("UPDATE trips SET name = ? WHERE id = ?").run("Renamed trip", "trip-1");
  const after = db.prepare("SELECT updated_at FROM trips WHERE id = ?").get("trip-1").updated_at;
  assert.ok(after >= before);

  expectThrows(
    () => db.prepare("UPDATE trips SET status = ? WHERE id = ?").run("completed", "trip-1"),
    /Invalid trip status transition/,
  );

  db.prepare("UPDATE trips SET status = ? WHERE id = ?").run("collecting", "trip-1");
  assert.equal(db.prepare("SELECT status FROM trips WHERE id = ?").get("trip-1").status, "collecting");

  db.prepare("UPDATE trips SET archived_at = ? WHERE id = ?").run(
    "2026-01-01T00:00:00.000Z",
    "trip-1",
  );
  expectThrows(
    () => db.prepare("UPDATE trips SET status = ? WHERE id = ?").run("analyzing", "trip-1"),
    /Unarchive this trip before changing its status/,
  );
  db.prepare("UPDATE trips SET archived_at = NULL WHERE id = ?").run("trip-1");

  db.prepare(
    `INSERT INTO destinations (id, trip_id, name, compatibility_score)
     VALUES (?, ?, ?, ?)`,
  ).run("destination-1", "trip-1", "Lisbon", 92);
  db.prepare(
    `INSERT INTO votes (id, participant_id, destination_id, rank) VALUES (?, ?, ?, ?)`,
  ).run("vote-1", "participant-1", "destination-1", 1);

  expectThrows(
    () => db.prepare("INSERT INTO votes (id, participant_id, destination_id, rank) VALUES (?, ?, ?, ?)")
      .run("vote-2", "participant-1", "destination-1", 2),
    /UNIQUE constraint failed: votes.participant_id, votes.destination_id/,
  );

  insertTrip(db, "trip-2", "organizer-1", { name: "Other trip" });
  db.prepare(
    `INSERT INTO destinations (id, trip_id, name, compatibility_score)
     VALUES (?, ?, ?, ?)`,
  ).run("destination-2", "trip-2", "Oslo", 80);
  expectThrows(
    () => db.prepare("INSERT INTO votes (id, participant_id, destination_id, rank) VALUES (?, ?, ?, ?)")
      .run("vote-3", "participant-1", "destination-2", 2),
    /Participant and destination must belong to the same trip/,
  );

  db.close();
});

test("sessions and reset tokens cascade with users and enforce unique hashes", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");

  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at)
     VALUES (?, ?, ?, ?)`,
  ).run("session-1", "organizer-1", "c".repeat(64), "2099-01-01T00:00:00.000Z");
  db.prepare(
    `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
     VALUES (?, ?, ?, ?)`,
  ).run("reset-1", "organizer-1", "d".repeat(64), "2099-01-01T00:00:00.000Z");

  expectThrows(
    () => db.prepare("INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)")
      .run("session-2", "organizer-1", "c".repeat(64), "2099-01-01T00:00:00.000Z"),
    /UNIQUE constraint failed: sessions.token_hash/,
  );

  db.prepare("DELETE FROM profiles WHERE id = ?").run("organizer-1");
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM sessions").get().count, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM password_reset_tokens").get().count, 0);

  db.close();
});

test("Phase 6 migrations add AI columns, indexes, triggers, and relationships", () => {
  const db = createDatabase();
  const objects = db
    .prepare("SELECT type, name FROM sqlite_master ORDER BY type, name")
    .all();
  const names = objects.map((object) => object.name);

  for (const trigger of [
    "destinations_validate_recommendation_fields_insert",
    "destinations_validate_recommendation_fields_update",
    "prompts_validate_variant_config_insert",
    "prompts_validate_variant_config_update",
    "ai_usage_validate_generation_metadata_insert",
    "ai_usage_validate_generation_metadata_update",
  ]) {
    assert.ok(names.includes(trigger), `${trigger} is missing`);
  }
  for (const index of [
    "destinations_generation_id_idx",
    "ai_usage_fingerprint_idx",
    "prompts_name_version_variant_unique",
  ]) {
    assert.ok(names.includes(index), `${index} is missing`);
  }
  assert.ok(!names.includes("prompts_name_version_unique"));

  const destinationColumns = db
    .prepare("PRAGMA table_info(destinations)")
    .all()
    .map((column) => column.name);
  for (const column of [
    "region",
    "country",
    "accommodation_options",
    "suitability_explanation",
    "score_breakdown",
    "potential_conflicts",
    "generation_id",
    "accepted_at",
    "accepted_by",
  ]) {
    assert.ok(destinationColumns.includes(column), `destinations.${column} is missing`);
  }
  const usageColumns = db
    .prepare("PRAGMA table_info(ai_usage)")
    .all()
    .map((column) => column.name);
  for (const column of [
    "prompt_name",
    "ab_variant",
    "prompt_selection",
    "request_fingerprint",
    "score_weights",
    "attempts",
  ]) {
    assert.ok(usageColumns.includes(column), `ai_usage.${column} is missing`);
  }

  const destinationFks = db.prepare("PRAGMA foreign_key_list(destinations)").all();
  assert.ok(destinationFks.some((fk) => fk.table === "ai_usage" && fk.from === "generation_id"));
  assert.ok(destinationFks.some((fk) => fk.table === "profiles" && fk.from === "accepted_by"));

  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1", { status: "collecting" });
  db.prepare(
    `INSERT INTO prompts (id, prompt_name, version, variant, prompt_template, active)
     VALUES (?, ?, ?, ?, ?, 1)`,
  ).run("prompt-control", "destination_recommendations", 1, "control", "Template A");
  db.prepare(
    `INSERT INTO prompts (id, prompt_name, version, variant, prompt_template, active, traffic_weight)
     VALUES (?, ?, ?, ?, ?, 1, 0)`,
  ).run("prompt-variant", "destination_recommendations", 1, "detail", "Template B");
  expectThrows(
    () => db.prepare(
      `INSERT INTO prompts (id, prompt_name, version, variant, prompt_template, active)
       VALUES (?, ?, ?, ?, ?, 1)`,
    ).run("prompt-duplicate", "destination_recommendations", 1, "control", "Template C"),
    /UNIQUE constraint failed: prompts.prompt_name, prompts.version, prompts.variant/,
  );
  expectThrows(
    () => db.prepare(
      `INSERT INTO prompts (id, prompt_name, version, variant, prompt_template, active, traffic_weight)
       VALUES (?, ?, ?, ?, ?, 1, 101)`,
    ).run("prompt-invalid", "destination_recommendations", 2, "bad", "Template D"),
    /Invalid prompt traffic weight/,
  );

  db.prepare(
    `INSERT INTO ai_usage (id, trip_id, provider, model, prompt_version, request_fingerprint, score_weights)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run("usage-1", "trip-1", "google", "gemini-2.5-flash", 1, "fingerprint-1", '{"budget":0.3}');
  expectThrows(
    () => db.prepare(
      `INSERT INTO ai_usage (id, trip_id, provider, model, prompt_version, prompt_selection)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run("usage-bad", "trip-1", "google", "gemini-2.5-flash", 1, "unknown"),
    /Invalid prompt selection/,
  );
  expectThrows(
    () => db.prepare("UPDATE ai_usage SET score_weights = ? WHERE id = ?").run("{", "usage-1"),
    /Invalid score weights JSON/,
  );

  db.prepare(
    `INSERT INTO destinations (id, trip_id, name, region, country, generation_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run("destination-1", "trip-1", "Lisbon", "Lisbon", "Portugal", "usage-1");
  expectThrows(
    () => db.prepare("UPDATE destinations SET accepted_at = ? WHERE id = ?")
      .run("2026-01-01T00:00:00.000Z", "destination-1"),
    /Invalid destination acceptance state/,
  );
  db.prepare("UPDATE destinations SET updated_at = ? WHERE id = ?")
    .run("2000-01-01T00:00:00.000Z", "destination-1");
  db.prepare("UPDATE destinations SET region = ? WHERE id = ?").run("Centro", "destination-1");
  const updated = db.prepare("SELECT updated_at, region FROM destinations WHERE id = ?")
    .get("destination-1");
  assert.equal(updated.region, "Centro");
  assert.ok(updated.updated_at > "2000-01-01T00:00:00.000Z");

  db.prepare("UPDATE destinations SET accepted_at = ?, accepted_by = ? WHERE id = ?")
    .run("2026-01-01T00:00:00.000Z", "organizer-1", "destination-1");
  assert.equal(
    db.prepare("SELECT accepted_by FROM destinations WHERE id = ?").get("destination-1").accepted_by,
    "organizer-1",
  );
  expectThrows(
    () => db.prepare("UPDATE destinations SET potential_conflicts = ? WHERE id = ?")
      .run("[1,2,3,4,5,6,7,8,9,10,11]", "destination-1"),
    /Invalid destination array limits/,
  );

  db.close();
});

test("shortlist publishing columns and state constraints are enforced", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");

  const tripColumns = db.prepare("PRAGMA table_info(trips)").all().map((row) => row.name);
  for (const column of [
    "shortlist_published_at",
    "shortlist_published_by",
    "shortlist_version",
  ]) {
    assert.ok(tripColumns.includes(column), `${column} is missing from trips`);
  }

  const destinationColumns = db
    .prepare("PRAGMA table_info(destinations)")
    .all()
    .map((row) => row.name);
  for (const column of ["published_at", "manual"]) {
    assert.ok(destinationColumns.includes(column), `${column} is missing from destinations`);
  }

  const now = "2026-11-28T12:00:00.000Z";
  expectThrows(
    () => db.prepare("UPDATE trips SET shortlist_published_at = ? WHERE id = ?").run(now, "trip-1"),
    /Invalid shortlist publish state/,
  );
  expectThrows(
    () => db.prepare("UPDATE trips SET shortlist_version = ? WHERE id = ?").run(-1, "trip-1"),
    /Invalid shortlist version/,
  );
  db.prepare(
    "UPDATE trips SET shortlist_published_at = ?, shortlist_published_by = ?, shortlist_version = 1 WHERE id = ?",
  ).run(now, "organizer-1", "trip-1");

  db.prepare(
    `INSERT INTO destinations (id, trip_id, name, status)
     VALUES (?, ?, ?, ?)`,
  ).run("destination-1", "trip-1", "Lisbon", "suggested");

  expectThrows(
    () => db.prepare("UPDATE destinations SET published_at = ? WHERE id = ?").run(now, "destination-1"),
    /Published destinations must be shortlisted/,
  );
  db.prepare("UPDATE destinations SET status = 'shortlisted' WHERE id = ?").run("destination-1");
  db.prepare("UPDATE destinations SET published_at = ? WHERE id = ?").run(now, "destination-1");
  expectThrows(
    () => db.prepare("UPDATE destinations SET status = 'rejected' WHERE id = ?").run("destination-1"),
    /Published destinations must be shortlisted/,
  );
  db.prepare("UPDATE destinations SET published_at = NULL WHERE id = ?").run("destination-1");
  db.prepare("UPDATE destinations SET status = 'rejected' WHERE id = ?").run("destination-1");

  const destination = db
    .prepare("SELECT manual, published_at, status FROM destinations WHERE id = ?")
    .get("destination-1");
  assert.equal(destination.manual, 0);
  assert.equal(destination.published_at, null);
  assert.equal(destination.status, "rejected");

  db.close();
});
