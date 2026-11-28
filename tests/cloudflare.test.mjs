import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

test("Wrangler config binds the existing D1 database and TripRoom Durable Object", () => {
  const config = read("wrangler.jsonc");
  assert.match(config, /"name": "packvote"/);
  assert.match(config, /"main": "\.\/worker\.ts"/);
  assert.match(config, /"database_name": "packvote"/);
  assert.match(config, /"database_id": "f0888140-f9e0-4cdf-9d92-5add8259aaf8"/);
  assert.match(config, /"name": "TRIP_ROOM"/);
  assert.match(config, /"class_name": "TripRoom"/);
  assert.match(config, /"new_sqlite_classes": \["TripRoom"\]/);
  assert.match(config, /"nodejs_compat"/);
  assert.match(config, /"AI_MODEL": "gemini-2\.5-flash"/);
  assert.match(config, /"AI_PROMPT_NAME": "destination_recommendations"/);
  assert.match(config, /"AI_WEIGHT_BUDGET": "0\.30"/);
  assert.match(config, /"AI_COST_PER_MILLION_INPUT_TOKENS": "0"/);
  assert.doesNotMatch(config, /GEMINI_API_KEY/);
});

test("custom Worker reuses the OpenNext fetch handler and exports the DO", () => {
  const worker = read("worker.ts");
  assert.match(worker, /\.open-next\/worker\.js/);
  assert.match(worker, /fetch: handler\.fetch/);
  assert.match(worker, /export \{ TripRoom \}/);

  const config = read("open-next.config.ts");
  assert.match(config, /defineCloudflareConfig/);

  const nextConfig = read("next.config.ts");
  assert.match(nextConfig, /initOpenNextCloudflareForDev\(\)/);
});

test("TripRoom implements one-room-per-trip WebSockets, presence, dedupe, and cleanup", () => {
  const room = read("src/durable-objects/trip-room.ts");
  assert.match(room, /extends DurableObject/);
  assert.match(room, /blockConcurrencyWhile/);
  assert.match(room, /CREATE TABLE IF NOT EXISTS room_events/);
  assert.match(room, /ctx\.acceptWebSocket\(server, \[tripId, role\]\)/);
  assert.match(room, /new Response\(null, \{ status: 101, webSocket: client \}\)/);
  assert.match(room, /webSocketClose/);
  assert.match(room, /webSocketError/);
  assert.match(room, /setAlarm/);
  assert.match(room, /async alarm\(\)/);
  assert.match(room, /SELECT id FROM room_events WHERE id = \?/);
  assert.match(room, /INSERT INTO room_events/);
});

test("WebSocket route authorizes before forwarding trusted identity headers", () => {
  const route = read("src/app/api/trips/[tripId]/room/route.ts");
  assert.match(route, /getSessionUser\(\)/);
  assert.match(route, /PARTICIPANT_COOKIE/);
  assert.match(route, /sha256Hex\(token\)/);
  assert.match(route, /eq\(participants\.status, "joined"\)/);
  assert.match(route, /headers\.delete\("x-packvote-role"\)/);
  assert.match(route, /headers\.set\("x-packvote-role", identity\.role\)/);
  assert.match(route, /getByName\(tripId\)\.fetch/);
  assert.match(route, /return new Response\("Not authorized for this trip room", \{ status: 403 \}\)/);
});

test("D1 persistence happens before realtime broadcasts", () => {
  const actions = read("src/app/actions/trips.ts");
  const persisted = actions.indexOf(".returning({ id: trips.id })");
  const broadcast = actions.indexOf("notifyVotingClosed(parsed.data.tripId)");
  assert.ok(persisted > -1 && broadcast > persisted);

  const helpers = read("src/lib/realtime/trip-room.ts");
  assert.match(helpers, /getByName\(tripId\)/);
  assert.match(helpers, /publishTripEvent/);
  for (const notification of [
    "notifyPreferencesProgress",
    "notifyPreferenceCollectionClosed",
    "notifyPreferenceCollectionReopened",
    "notifyVoteCast",
    "notifyVotingClosed",
    "notifyDestinationSelected",
    "notifyShortlistPublished",
    "notifyShortlistUpdated",
    "notifyParticipantJoined",
    "notifyParticipantLeft",
  ]) {
    assert.match(helpers, new RegExp(notification));
  }

  const types = read("src/lib/realtime/types.ts");
  for (const event of [
    "participant_joined",
    "participant_left",
    "shortlist_published",
    "shortlist_updated",
  ]) {
    assert.match(types, new RegExp(event));
  }
});

test("client hook reconnects automatically and keeps presence/event state", () => {
  const hook = read("src/hooks/use-trip-room.ts");
  assert.match(hook, /new WebSocket/);
  assert.match(hook, /retryRef\.current/);
  assert.match(hook, /setTimeout\(connect, delay\)/);
  assert.match(hook, /JSON\.stringify\(\{ type: "ping" \}\)/);
  assert.match(hook, /message\.type === "presence"/);
  assert.match(hook, /message\.type === "event"/);
});

test("Gemini integration keeps credentials server-side and uses the official SDK", () => {
  const client = read("src/lib/ai/client.ts");
  assert.match(client, /import "server-only"/);
  assert.match(client, /@google\/genai/);
  assert.match(client, /new GoogleGenAI/);
  assert.match(client, /apiKey/);
  assert.doesNotMatch(client, /NEXT_PUBLIC_/);

  const config = read("src/lib/ai/config.mjs");
  assert.match(config, /GEMINI_API_KEY/);
  assert.match(config, /AI_MODEL/);
  assert.doesNotMatch(config, /NEXT_PUBLIC_/);

  const devVars = read(".dev.vars.example");
  assert.match(devVars, /# GEMINI_API_KEY=/);
  const augment = read("cloudflare-env-augment.d.ts");
  assert.match(augment, /GEMINI_API_KEY\?: string/);

  const action = read("src/app/actions/recommendations.ts");
  assert.match(action, /aggregatePreferences/);
  assert.match(action, /runGeneration/);
  assert.match(action, /calculateCompatibility/);
  assert.match(action, /requestFingerprint/);
  assert.match(action, /setRecommendationAcceptanceAction/);

  const response = read("src/lib/ai/response.mjs");
  assert.match(response, /recommendationResponseSchema/);
  assert.match(response, /z\.toJSONSchema/);
});

test("shortlist publishing persists in D1 before aggregate room notifications", () => {
  const action = read("src/app/actions/recommendations.ts");
  for (const name of [
    "setRecommendationAcceptanceAction",
    "removeRecommendationAction",
    "restoreRecommendationAction",
    "publishShortlistAction",
    "unpublishShortlistAction",
    "addManualDestinationAction",
  ]) {
    assert.match(action, new RegExp(`export async function ${name}`));
  }

  const publishStart = action.indexOf("export async function publishShortlistAction");
  const publishAction = action.slice(publishStart);
  const persisted = publishAction.indexOf("await db.batch");
  const broadcast = publishAction.indexOf("await broadcastShortlistChange");
  assert.ok(persisted > -1 && broadcast > persisted);

  assert.match(action, /nextShortlistState/);
  assert.match(action, /shortlistEventPayload/);
  assert.match(action, /not a live price/);
  assert.match(action, /^"use server"/);
  assert.doesNotMatch(action, /NEXT_PUBLIC_/);

  const state = read("src/lib/shortlist/state.mjs");
  assert.match(state, /shortlist_published/);
  assert.match(state, /shortlist_updated/);
  assert.doesNotMatch(state, /specialRequirements/);
  assert.doesNotMatch(state, /additionalComments/);
});
