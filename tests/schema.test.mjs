import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const migration = [
  read("supabase/migrations/0001_initial_schema.sql"),
  read("supabase/migrations/0002_rls_policies.sql"),
  read("supabase/migrations/0003_trip_management.sql"),
].join("\n");

const tables = [
  "profiles",
  "trips",
  "invitations",
  "participants",
  "preferences",
  "destinations",
  "votes",
  "prompts",
  "ai_usage",
];

test("migrations define every required table with a UUID primary key", () => {
  for (const table of tables) {
    assert.match(
      migration,
      new RegExp(`create table if not exists public\\.${table} \\(`),
      `${table} table is missing`,
    );
  }

  const uuidPrimaryKeys = migration.match(/id uuid primary key/g) ?? [];
  assert.equal(
    uuidPrimaryKeys.length,
    tables.length,
    "every table must use a UUID primary key",
  );
});

test("migrations include foreign keys, indexes, checks, and updated-at triggers", () => {
  assert.ok(
    (migration.match(/references (public|auth)\./g) ?? []).length >= 9,
    "expected at least 9 foreign keys",
  );
  assert.ok(
    (migration.match(/create index if not exists/g) ?? []).length >= 13,
    "expected the documented indexes",
  );
  assert.ok(
    (migration.match(/check \(/g) ?? []).length >= 20,
    "expected check constraints across the schema",
  );
  assert.ok(
    (migration.match(/constraint [a-z_]+ check/g) ?? []).length >= 5,
    "expected named check constraints",
  );
  assert.ok(
    (migration.match(/unique/g) ?? []).length >= 8,
    "expected unique constraints",
  );

  for (const table of ["profiles", "trips", "preferences", "destinations"]) {
    assert.match(
      migration,
      new RegExp(`before update on public\\.${table}`),
      `${table} needs an updated_at trigger`,
    );
  }
});

test("all application tables have row level security enabled", () => {
  for (const table of tables) {
    assert.match(
      migration,
      new RegExp(`alter table public\\.${table} enable row level security;`),
      `RLS is not enabled on ${table}`,
    );
  }
});

test("participant access is based on hashed invite tokens", () => {
  assert.match(migration, /x-participant-token/);
  assert.match(migration, /encode\(digest\(v_token, 'sha256'\), 'hex'\)/);
  assert.match(migration, /create or replace function public\.accept_invitation/);
  assert.match(migration, /create or replace function public\.participant_can_access_trip/);
  assert.match(
    migration,
    /participant_id = \(select public\.current_participant_id\(\)\)/,
  );
  assert.match(
    migration,
    /grant select on public\.trips, public\.destinations to anon;/,
  );
});

test("SQL permission test script exercises organizer and participant isolation", () => {
  const sql = read("supabase/tests/rls_permissions.sql");
  assert.match(sql, /client-supplied organizer id was accepted/);
  assert.match(sql, /participant wrote another participant preferences/);
  assert.match(sql, /participant voted outside authorized trip/);
  assert.match(sql, /revoked participant token must no longer authorize access/);
});
