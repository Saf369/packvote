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
  return db;
}

function insertProfile(db, id, email) {
  db.prepare(
    `INSERT INTO profiles (id, full_name, email, password_hash)
     VALUES (?, ?, ?, ?)`,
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

function insertInvitation(db, id, tripId, tokenHash, expiresAt, createdAt) {
  db.prepare(
    `INSERT INTO invitations (id, trip_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, COALESCE(?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')))`,
  ).run(id, tripId, tokenHash, expiresAt, createdAt ?? null);
}

function insertParticipant(db, id, tripId, tokenHash, options = {}) {
  db.prepare(
    `INSERT INTO participants
       (id, trip_id, name, email, access_token_hash, status, joined_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    tripId,
    options.name ?? "Alex Rivera",
    options.email ?? null,
    tokenHash,
    options.status ?? "invited",
    options.joinedAt ?? null,
  );
}

function expectThrows(fn, pattern) {
  assert.throws(fn, (error) => {
    assert.match(error.message, pattern);
    return true;
  });
}

test("invitation actions hash tokens, check ownership, and persist before broadcasting", () => {
  const actions = read("src/app/actions/invitations.ts");
  for (const action of [
    "createInvitationAction",
    "revokeInvitationAction",
    "removeParticipantAction",
  ]) {
    assert.match(actions, new RegExp(`export async function ${action}`));
  }

  assert.match(actions, /randomToken\(32\)/);
  assert.match(actions, /sha256Hex\(token\)/);
  assert.match(actions, /tokenHash,/);
  assert.match(actions, /accessTokenHash: tokenHash/);
  assert.match(actions, /invitePath/);
  assert.doesNotMatch(actions, /invitePath: token/);
  assert.match(actions, /requireOrganizerTrip\(/);
  assert.match(actions, /revalidatePath\(`\/trips\/\$\{tripId\}`\)/);

  const persisted = actions.indexOf(".returning({ id: invitations.id })");
  const revoked = actions.indexOf("set({ revokedAt: now })");
  const removed = actions.indexOf(".delete(participants)");
  assert.ok(persisted > -1 && revoked > persisted && removed > revoked);
  assert.match(actions.slice(removed), /broadcastLeave\(trip\.id, participant\.id\)/);

  const join = read("src/app/actions/participant.ts");
  const joined = join.indexOf('.set({ status: "joined", joinedAt: now })');
  assert.ok(joined > -1);
  assert.match(join.slice(joined), /notifyParticipantJoined/);
  assert.match(join, /gt\(invitations\.expiresAt, now\)/);
  assert.match(join, /isNull\(invitations\.revokedAt\)/);
  assert.match(join, /PARTICIPANT_COOKIE/);
  assert.match(join, /status === "declined"/);
});

test("expiry choices are validated and invitation links prefill the join form", () => {
  const validation = read("src/lib/invitations/validation.ts");
  assert.match(validation, /\[1, 7, 30\] as const/);
  assert.match(validation, /z\.string\(\)\.uuid/);
  assert.match(validation, /\.max\(30/);

  const joinPage = read("src/app/(marketing)/join/page.tsx");
  assert.match(joinPage, /searchParams: JoinSearchParams/);
  assert.match(joinPage, /typeof params\.token === "string"/);
  assert.match(joinPage, /<Suspense fallback=\{<JoinInviteFallback \/>\}>/);

  const form = read("src/components/participant/invite-token-form.tsx");
  assert.match(form, /initialToken\?: string/);
  assert.match(form, /defaultValue=\{initialToken\}/);
});

test("organizer UI exposes copy, Web Share, WhatsApp, statuses, and removal", () => {
  const manager = read("src/components/dashboard/invitation-manager.tsx");
  assert.match(manager, /createInvitationAction/);
  assert.match(manager, /INVITATION_EXPIRY_OPTIONS/);
  assert.match(manager, /<CopyButton/);
  assert.match(manager, /<ShareInvitationButton/);
  assert.match(manager, /<WhatsAppInvitationButton/);
  assert.match(manager, /shown only once/);

  const share = read("src/components/dashboard/share-invitation-button.tsx");
  assert.match(share, /navigator\.share/);
  assert.match(share, /https:\/\/wa\.me\/\?text=/);

  const list = read("src/components/dashboard/participant-list.tsx");
  assert.match(list, /revokeInvitationAction/);
  assert.match(list, /removeParticipantAction/);
  assert.match(list, /Link expired/);
  assert.match(list, /Link revoked/);
  assert.match(list, /Joined/);

  const page = read("src/app/(dashboard)/trips/[tripId]/page.tsx");
  assert.match(page, /<InvitationManager/);
  assert.match(page, /<ParticipantList/);
});

test("invitation hashes are unique, 64 characters, and expire after creation", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");
  insertInvitation(db, "invite-1", "trip-1", "a".repeat(64), "2099-01-01T00:00:00.000Z");

  expectThrows(
    () => insertInvitation(db, "invite-2", "trip-1", "a".repeat(64), "2099-01-02T00:00:00.000Z"),
    /UNIQUE constraint failed: invitations.token_hash/,
  );
  expectThrows(
    () => insertInvitation(db, "invite-3", "trip-1", "b".repeat(63), "2099-01-02T00:00:00.000Z"),
    /CHECK constraint failed: invitations_token_hash_length/,
  );
  expectThrows(
    () => insertInvitation(
      db,
      "invite-4",
      "trip-1",
      "c".repeat(64),
      "2098-01-01T00:00:00.000Z",
      "2099-01-01T00:00:00.000Z",
    ),
    /CHECK constraint failed: invitations_expiry/,
  );

  db.close();
});

test("expired, revoked, and already-used invitations cannot be joined", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");

  const joinable = db.prepare(
    `SELECT id FROM invitations
     WHERE token_hash = ?
       AND revoked_at IS NULL
       AND expires_at > ?
     LIMIT 1`,
  );

  insertInvitation(db, "invite-valid", "trip-1", "a".repeat(64), "2099-01-01T00:00:00.000Z");
  insertParticipant(db, "participant-1", "trip-1", "a".repeat(64));
  assert.equal(joinable.get("a".repeat(64), new Date().toISOString()).id, "invite-valid");

  insertInvitation(
    db,
    "invite-expired",
    "trip-1",
    "b".repeat(64),
    "2020-01-01T00:00:00.000Z",
    "2019-01-01T00:00:00.000Z",
  );
  assert.equal(joinable.get("b".repeat(64), new Date().toISOString()), undefined);

  db.prepare("UPDATE invitations SET revoked_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    "invite-valid",
  );
  assert.equal(joinable.get("a".repeat(64), new Date().toISOString()), undefined);

  const invited = db
    .prepare(
      `SELECT id FROM participants
       WHERE access_token_hash = ? AND trip_id = ? AND status = 'invited'`,
    )
    .get("a".repeat(64), "trip-1");
  db.prepare("UPDATE participants SET status = ?, joined_at = ? WHERE id = ?").run(
    "joined",
    new Date().toISOString(),
    invited.id,
  );
  assert.equal(
    db.prepare("SELECT id FROM participants WHERE id = ? AND status = 'invited'").get(invited.id),
    undefined,
  );

  db.close();
});

test("duplicate registrations are rejected by hashed token and trip email", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");
  insertParticipant(db, "participant-1", "trip-1", "a".repeat(64), {
    email: "alex@example.com",
  });

  expectThrows(
    () => insertParticipant(db, "participant-2", "trip-1", "a".repeat(64), {
      email: "other@example.com",
    }),
    /UNIQUE constraint failed: participants.access_token_hash/,
  );
  expectThrows(
    () => insertParticipant(db, "participant-3", "trip-1", "b".repeat(64), {
      email: "alex@example.com",
    }),
    /UNIQUE constraint failed: participants.trip_id, participants.email/,
  );

  db.close();
});

test("participant tokens and organizer actions are scoped to one trip", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer-a@example.com");
  insertProfile(db, "organizer-2", "organizer-b@example.com");
  insertTrip(db, "trip-1", "organizer-1");
  insertTrip(db, "trip-2", "organizer-2");
  insertParticipant(db, "participant-1", "trip-1", "a".repeat(64), {
    status: "joined",
    joinedAt: new Date().toISOString(),
  });

  assert.equal(
    db.prepare("SELECT id FROM trips WHERE id = ? AND organizer_id = ?").get("trip-1", "organizer-2"),
    undefined,
  );
  assert.equal(
    db.prepare(
      `SELECT id FROM participants
       WHERE access_token_hash = ? AND trip_id = ? AND status = 'joined'`,
    ).get("a".repeat(64), "trip-2"),
    undefined,
  );
  assert.equal(
    db.prepare(
      `SELECT id FROM participants
       WHERE access_token_hash = ? AND trip_id = ? AND status = 'joined'`,
    ).get("a".repeat(64), "trip-1").id,
    "participant-1",
  );

  db.close();
});

test("removing a participant revokes its link and cascades related records", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");
  const tokenHash = "e".repeat(64);
  insertInvitation(db, "invite-1", "trip-1", tokenHash, "2099-01-01T00:00:00.000Z");
  insertParticipant(db, "participant-1", "trip-1", tokenHash, {
    status: "joined",
    joinedAt: new Date().toISOString(),
  });
  db.prepare("INSERT INTO preferences (id, participant_id) VALUES (?, ?)").run(
    "preference-1",
    "participant-1",
  );
  db.prepare(
    `INSERT INTO destinations (id, trip_id, name) VALUES (?, ?, ?)`,
  ).run("destination-1", "trip-1", "Lisbon");
  db.prepare(
    `INSERT INTO votes (id, participant_id, destination_id, rank) VALUES (?, ?, ?, ?)`,
  ).run("vote-1", "participant-1", "destination-1", 1);

  db.prepare(
    `UPDATE invitations SET revoked_at = ?
     WHERE trip_id = ? AND token_hash = ? AND revoked_at IS NULL`,
  ).run(new Date().toISOString(), "trip-1", tokenHash);
  db.prepare("DELETE FROM participants WHERE id = ? AND trip_id = ?").run(
    "participant-1",
    "trip-1",
  );

  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM participants").get().count, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM preferences").get().count, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM votes").get().count, 0);
  assert.ok(db.prepare("SELECT revoked_at FROM invitations WHERE id = ?").get("invite-1").revoked_at);

  db.close();
});

test("revoking an invitation disables the linked participant session", () => {
  const db = createDatabase();
  insertProfile(db, "organizer-1", "organizer@example.com");
  insertTrip(db, "trip-1", "organizer-1");
  const tokenHash = "f".repeat(64);
  insertInvitation(db, "invite-1", "trip-1", tokenHash, "2099-01-01T00:00:00.000Z");
  insertParticipant(db, "participant-1", "trip-1", tokenHash, {
    status: "joined",
    joinedAt: new Date().toISOString(),
  });

  const now = new Date().toISOString();
  db.prepare("UPDATE invitations SET revoked_at = ? WHERE id = ?").run(now, "invite-1");
  db.prepare("UPDATE participants SET status = 'declined', joined_at = NULL WHERE id = ?").run(
    "participant-1",
  );

  assert.equal(
    db.prepare(
      `SELECT id FROM participants
       WHERE access_token_hash = ? AND trip_id = ? AND status = 'joined'`,
    ).get(tokenHash, "trip-1"),
    undefined,
  );
  expectThrows(
    () => db.prepare("UPDATE participants SET joined_at = ? WHERE id = ?").run(now, "participant-1"),
    /CHECK constraint failed: participants_joined_at/,
  );

  db.close();
});
