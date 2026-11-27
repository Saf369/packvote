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

test("client and server Supabase clients are kept separate", () => {
  const files = sourceFiles().join("\n");
  assert.match(files, /createBrowserClient/);
  assert.match(files, /createServerClient/);
  assert.match(files, /getAll\(\)/);
  assert.match(files, /setAll\(/);
});

test("no service-role key is referenced by application code or env example", () => {
  const files = sourceFiles().join("\n");
  assert.doesNotMatch(files, /SUPABASE_SERVICE_ROLE_KEY|serviceRoleKey/i);

  const envExample = readFileSync(new URL(".env.example", root), "utf8");
  assert.match(envExample, /NEXT_PUBLIC_SUPABASE_URL=/);
  assert.match(envExample, /NEXT_PUBLIC_SUPABASE_ANON_KEY=/);
  assert.doesNotMatch(envExample, /SUPABASE_SERVICE_ROLE_KEY|serviceRoleKey/i);
});

test("proxy verifies claims before allowing protected routes", () => {
  const proxy = readFileSync(new URL("src/proxy.ts", root), "utf8");
  assert.match(proxy, /getClaims\(\)/);
  assert.match(proxy, /protectedPrefixes/);
  assert.doesNotMatch(proxy, /await supabase\.auth\.getSession\(\)/);
});

test("auth flows exist for signup, signin, logout, and recovery", () => {
  const authActions = readFileSync(
    new URL("src/app/actions/auth.ts", root),
    "utf8",
  );
  for (const action of [
    "signUpAction",
    "signInAction",
    "signOutAction",
    "forgotPasswordAction",
    "updatePasswordAction",
  ]) {
    assert.match(authActions, new RegExp(`export async function ${action}`));
  }
});

test("trip mutations verify the signed-in organizer before writing", () => {
  const actions = readFileSync(
    new URL("src/app/actions/trips.ts", root),
    "utf8",
  );
  assert.match(actions, /requireUser\(\)/);
  assert.match(actions, /requireOrganizerTrip\(/);
  assert.match(actions, /\.eq\("organizer_id", user\.id\)/);

  const dal = readFileSync(new URL("src/lib/auth/dal.ts", root), "utf8");
  assert.match(dal, /\.eq\("organizer_id", user\.id\)/);
});
