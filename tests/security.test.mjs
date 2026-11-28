import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const srcRoot = fileURLToPath(new URL("src/", root));

function sourceFiles(directory = srcRoot) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [readFileSync(path, "utf8")] : [];
  });
}

test("application code and configuration no longer depend on Supabase", () => {
  const files = [
    ...sourceFiles(),
    readFileSync(new URL("worker.ts", root), "utf8"),
    readFileSync(new URL("wrangler.jsonc", root), "utf8"),
    readFileSync(new URL("next.config.ts", root), "utf8"),
    readFileSync(new URL("package.json", root), "utf8"),
    readFileSync(new URL(".env.example", root), "utf8"),
  ].join("\n");

  assert.doesNotMatch(files, /supabase/i);
  assert.doesNotMatch(files, /NEXT_PUBLIC_SUPABASE/i);
});

test("auth uses salted PBKDF2 hashes, opaque tokens, and D1 sessions", () => {
  const crypto = readFileSync(new URL("src/lib/auth/crypto.ts", root), "utf8");
  assert.match(crypto, /PBKDF2/);
  assert.match(crypto, /crypto\.getRandomValues/);
  assert.match(crypto, /sha256Hex/);
  assert.match(crypto, /constantTimeEqual/);

  const session = readFileSync(new URL("src/lib/auth/session.ts", root), "utf8");
  assert.match(session, /SESSION_COOKIE/);
  assert.match(session, /httpOnly: true/);
  assert.match(session, /sameSite: "lax"/);
  assert.match(session, /from\(sessions\)/);
  assert.match(session, /gt\(sessions\.expiresAt/);

  const envExample = readFileSync(new URL(".env.example", root), "utf8");
  assert.doesNotMatch(envExample, /service[_-]?role/i);
});

test("proxy only performs an optimistic cookie check", () => {
  const proxy = readFileSync(new URL("src/proxy.ts", root), "utf8");
  assert.match(proxy, /SESSION_COOKIE/);
  assert.match(proxy, /protectedPrefixes/);
  assert.doesNotMatch(proxy, /supabase/i);
  assert.doesNotMatch(proxy, /db\.|getDb\(/);
});

test("auth flows exist for signup, signin, logout, and recovery", () => {
  const authActions = readFileSync(new URL("src/app/actions/auth.ts", root), "utf8");
  for (const action of [
    "signUpAction",
    "signInAction",
    "signOutAction",
    "forgotPasswordAction",
    "updatePasswordAction",
  ]) {
    assert.match(authActions, new RegExp(`export async function ${action}`));
  }
  assert.match(authActions, /verifyPassword/);
  assert.match(authActions, /createPasswordResetToken/);
  assert.match(authActions, /consumePasswordResetToken/);
});

test("trip mutations verify the signed-in organizer before writing", () => {
  const actions = readFileSync(new URL("src/app/actions/trips.ts", root), "utf8");
  assert.match(actions, /requireUser\(\)/);
  assert.match(actions, /requireOrganizerTrip\(/);
  assert.match(actions, /eq\(trips\.organizerId, user\.id\)/);

  const dal = readFileSync(new URL("src/lib/auth/dal.ts", root), "utf8");
  assert.match(dal, /getSessionUser\(\)/);
  assert.match(dal, /eq\(trips\.organizerId, user\.id\)/);
});

test("participant tokens are hashed and scoped to one trip", () => {
  const participant = readFileSync(new URL("src/lib/auth/participant.ts", root), "utf8");
  assert.match(participant, /sha256Hex\(token\)/);
  assert.match(participant, /eq\(participants\.accessTokenHash, tokenHash\)/);
  assert.match(participant, /eq\(participants\.tripId, tripId\)/);

  const join = readFileSync(new URL("src/app/actions/participant.ts", root), "utf8");
  assert.match(join, /PARTICIPANT_COOKIE/);
  assert.match(join, /httpOnly: true/);
  assert.match(join, /eq\(invitations\.tokenHash, tokenHash\)/);
  assert.match(join, /gt\(invitations\.expiresAt, now\)/);
});
