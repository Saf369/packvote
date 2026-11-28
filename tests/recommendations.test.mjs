import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import Database from "better-sqlite3";

import { aggregatePreferences } from "../src/lib/ai/aggregate.mjs";
import {
  estimateRequestCost,
  readAiConfig,
} from "../src/lib/ai/config.mjs";
import { DEFAULT_SCORE_WEIGHTS } from "../src/lib/ai/constants.mjs";
import {
  AiQuotaError,
  AiResponseError,
  AiTransientError,
  runGeneration,
} from "../src/lib/ai/generate.mjs";
import { stableBucket, stableFingerprint } from "../src/lib/ai/hash.mjs";
import { DEFAULT_PROMPT_TEMPLATE, renderPrompt } from "../src/lib/ai/prompt.mjs";
import { recommendationResponseSchema } from "../src/lib/ai/response.mjs";
import { calculateCompatibility } from "../src/lib/ai/scoring.mjs";
import {
  ACCOMMODATION_OPTIONS,
  INTEREST_OPTIONS,
} from "../src/lib/preferences/validation.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

const TRIP = {
  id: "trip-1",
  startingLocation: "Berlin, Germany",
  budgetMin: 150,
  budgetMax: 600,
  startDate: "2026-09-05",
  endDate: "2026-09-12",
  preferredDestinations: ["City break", "Cultural capital"],
  additionalRequirements: "",
};

function submittedPreferences() {
  return [
    {
      status: "submitted",
      budget: 350,
      availableFrom: "2026-09-01",
      availableTo: "2026-09-20",
      preferredDestinations: ["City break"],
      interests: ["Food and drink", "Museums and history"],
      accommodationPreferences: ["Boutique hotel"],
      foodPreferences: ["Vegetarian"],
      transportationPreferences: ["Train"],
      specialRequirements: "wheelchair access near the metro",
      additionalComments: "My name is Sam and this is private.",
      participantId: "participant-1",
    },
    {
      status: "submitted",
      budget: 450,
      availableFrom: "2026-09-04",
      availableTo: "2026-09-14",
      preferredDestinations: ["Cultural capital"],
      interests: ["Food and drink"],
      accommodationPreferences: ["Apartment"],
      foodPreferences: ["Local cuisine"],
      transportationPreferences: ["Train", "Public transit"],
      specialRequirements: "",
      additionalComments: "",
      participantId: "participant-2",
    },
  ];
}

function validPayload(names = ["Lisbon", "Prague", "Vienna", "Porto", "Berlin"]) {
  return {
    destinations: names.map((name, index) => ({
      name,
      region: `Region ${index + 1}`,
      country: `Country ${index + 1}`,
      description: "A well-suited city break for the group.",
      estimatedCostPerPerson: 240 + index * 30,
      activities: ["Walking tour", "Local food market"],
      accommodationOptions: [
        {
          type: ACCOMMODATION_OPTIONS[index % ACCOMMODATION_OPTIONS.length],
          estimatedNightlyCost: 80 + index * 5,
        },
      ],
      advantages: ["Walkable centre", "Good transit"],
      disadvantages: ["Busy in peak season"],
      bestMonths: [5, 6, 9],
      interestTags: [INTEREST_OPTIONS[index % INTEREST_OPTIONS.length]],
      travelComplexity: index === 4 ? "low" : "medium",
      suitabilityExplanation: "Matches the group's aggregate interests and budget.",
      potentialConflicts: index === 0 ? ["September can be warm."] : [],
    })),
  };
}

function mockModel(responses) {
  const calls = [];
  let index = 0;
  return {
    calls,
    async generateContent(params) {
      calls.push(params);
      const next = responses[index] ?? responses[responses.length - 1];
      index += 1;
      if (next instanceof Error) throw next;
      return next;
    },
  };
}

function responseFor(payload, tokens = { input: 100, output: 200 }) {
  return {
    text: JSON.stringify(payload),
    usageMetadata: {
      promptTokenCount: tokens.input,
      candidatesTokenCount: tokens.output,
      totalTokenCount: tokens.input + tokens.output,
    },
  };
}

function createDatabase() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  for (const file of [
    "0000_initial.sql",
    "0001_triggers.sql",
    "0002_preferences_collection.sql",
    "0003_recommendation_engine.sql",
    "0004_shortlist_publishing.sql",
  ]) {
    db.exec(read(`migrations/${file}`));
  }
  return db;
}

test("preferences are reduced to an aggregate-only, stable profile", () => {
  const aggregation = aggregatePreferences({
    trip: TRIP,
    preferences: submittedPreferences(),
  });

  assert.equal(aggregation.submittedCount, 2);
  assert.deepEqual(aggregation.dates.months, [9]);
  assert.equal(aggregation.budget.target, 400);
  assert.equal(aggregation.interests[0].value, "Food and drink");
  assert.equal(aggregation.interests[0].count, 2);
  assert.equal(aggregation.constraints.specialRequirementsCount, 1);

  const serialized = JSON.stringify(aggregation);
  assert.doesNotMatch(serialized, /Sam/);
  assert.doesNotMatch(serialized, /participant-1/);
  assert.doesNotMatch(serialized, /wheelchair/);
  assert.match(aggregation.fingerprint, /^[0-9a-f]{16}$/);

  const reordered = aggregatePreferences({
    trip: TRIP,
    preferences: [...submittedPreferences()].reverse(),
  });
  assert.equal(aggregation.fingerprint, reordered.fingerprint);
});

test("prompt rendering embeds the aggregate and resolves every placeholder", () => {
  const aggregation = aggregatePreferences({
    trip: TRIP,
    preferences: submittedPreferences(),
  });
  const prompt = renderPrompt(DEFAULT_PROMPT_TEMPLATE, { aggregation });

  assert.match(prompt, /Berlin, Germany/);
  assert.match(prompt, /"submittedCount": 2/);
  assert.match(prompt, /Boutique hotel/);
  assert.doesNotMatch(prompt, /\{\{[A-Z_]+\}\}/);
  assert.doesNotMatch(prompt, /Sam/);
});

test("fingerprints and A/B buckets are deterministic and key-order independent", () => {
  assert.equal(
    stableFingerprint({ b: 1, a: [2, 3] }),
    stableFingerprint({ a: [2, 3], b: 1 }),
  );
  assert.notEqual(stableFingerprint({ a: 1 }), stableFingerprint({ a: 2 }));
  const bucket = stableBucket({ tripId: "trip-1", promptName: "recommendations" }, 100);
  assert.ok(bucket >= 0 && bucket < 100);
  assert.equal(bucket, stableBucket({ tripId: "trip-1", promptName: "recommendations" }, 100));
});

test("weights are configurable, validated, and used for cost estimates", () => {
  const defaults = readAiConfig({});
  assert.equal(defaults.model, "gemini-2.5-flash");
  assert.deepEqual(defaults.weights, DEFAULT_SCORE_WEIGHTS);
  assert.equal(
    Object.values(defaults.weights).reduce((sum, weight) => sum + weight, 0),
    1,
  );
  assert.throws(
    () => readAiConfig({ AI_WEIGHT_BUDGET: "0.9" }),
    /add up to 1/,
  );
  assert.equal(
    estimateRequestCost(
      {
        costPerMillionInputTokens: 2,
        costPerMillionOutputTokens: 8,
      },
      { inputTokens: 1_000_000, outputTokens: 500_000 },
    ),
    6,
  );
});

test("deterministic scoring is explainable, weighted, and reproducible", () => {
  const aggregation = aggregatePreferences({
    trip: TRIP,
    preferences: submittedPreferences(),
  });
  const candidate = validPayload().destinations[0];
  const result = calculateCompatibility(aggregation, candidate);

  assert.deepEqual(result, calculateCompatibility(aggregation, candidate));
  assert.equal(result.components.budget.weight, 0.3);
  assert.equal(result.components.date.weight, 0.25);
  assert.match(result.explanation, /Budget \d+(\.\d+)?\/100 \(30%\)/);
  assert.match(result.explanation, /Date \d+(\.\d+)?\/100 \(25%\)/);
  const expected = Object.values(result.components).reduce(
    (sum, component) => sum + component.score * component.weight,
    0,
  );
  assert.equal(result.score, Math.round(expected * 10) / 10);

  const expensive = calculateCompatibility(aggregation, {
    ...candidate,
    estimatedCostPerPerson: 5000,
  });
  assert.ok(expensive.score < result.score);
  assert.throws(
    () => calculateCompatibility(aggregation, candidate, { ...DEFAULT_SCORE_WEIGHTS, budget: 1 }),
    /add up to 1/,
  );
});

test("Zod rejects malformed Gemini output before anything is persisted", () => {
  assert.equal(recommendationResponseSchema.safeParse(validPayload()).success, true);
  const tooFew = validPayload(["Lisbon", "Prague", "Vienna", "Porto"]);
  assert.equal(recommendationResponseSchema.safeParse(tooFew).success, false);
  const badType = validPayload();
  badType.destinations[0].accommodationOptions[0].type = "Treehouse";
  assert.equal(recommendationResponseSchema.safeParse(badType).success, false);
  const badCost = validPayload();
  badCost.destinations[0].estimatedCostPerPerson = "free";
  assert.equal(recommendationResponseSchema.safeParse(badCost).success, false);
});

test("runGeneration validates a mocked SDK response and records token usage", async () => {
  const client = mockModel([responseFor(validPayload())]);
  const result = await runGeneration({
    modelClient: client,
    prompt: "Rendered prompt",
    config: { model: "gemini-2.5-flash", temperature: 0.2, maxOutputTokens: 8192 },
  });

  assert.equal(result.data.destinations.length, 5);
  assert.deepEqual(result.usage, { inputTokens: 100, outputTokens: 200, totalTokens: 300 });
  assert.equal(result.attempts, 1);
  assert.equal(client.calls[0].config.responseMimeType, "application/json");
  assert.ok(client.calls[0].config.responseJsonSchema);
});

test("runGeneration rejects malformed JSON and schema drift without retrying", async () => {
  const malformed = mockModel([{ text: "not json" }]);
  await assert.rejects(
    () => runGeneration({ modelClient: malformed, prompt: "Prompt" }),
    AiResponseError,
  );
  assert.equal(malformed.calls.length, 1);

  const invalidSchema = mockModel([responseFor(validPayload(["A", "B", "C", "D"]))]);
  await assert.rejects(
    () => runGeneration({ modelClient: invalidSchema, prompt: "Prompt" }),
    AiResponseError,
  );
  assert.equal(invalidSchema.calls.length, 1);
});

test("runGeneration retries transient failures with a bounded delay", async () => {
  const client = mockModel([
    Object.assign(new Error("Service unavailable"), { status: 503 }),
    Object.assign(new Error("Service unavailable"), { status: 503 }),
    responseFor(validPayload()),
  ]);
  const sleeps = [];
  const result = await runGeneration({
    modelClient: client,
    prompt: "Prompt",
    maxAttempts: 3,
    sleep: async (delay) => sleeps.push(delay),
  });

  assert.equal(result.attempts, 3);
  assert.equal(client.calls.length, 3);
  assert.deepEqual(sleeps, [250, 500]);
});

test("runGeneration maps quota and non-retryable API failures correctly", async () => {
  const quota = mockModel([
    Object.assign(new Error("Quota exceeded"), { status: 429 }),
  ]);
  await assert.rejects(
    () => runGeneration({
      modelClient: quota,
      prompt: "Prompt",
      maxAttempts: 2,
      sleep: async () => {},
    }),
    AiQuotaError,
  );
  assert.equal(quota.calls.length, 2);
  assert.equal(quota.calls[0].config.responseMimeType, "application/json");

  const auth = mockModel([Object.assign(new Error("Invalid API key"), { status: 401 })]);
  await assert.rejects(
    () => runGeneration({ modelClient: auth, prompt: "Prompt", maxAttempts: 3 }),
    (error) => error.name === "AiError" && error.status === 401,
  );
  assert.equal(auth.calls.length, 1);

  const network = mockModel([new Error("fetch failed")]);
  await assert.rejects(
    () => runGeneration({ modelClient: network, prompt: "Prompt", maxAttempts: 1 }),
    AiTransientError,
  );
  assert.equal(network.calls.length, 1);
});

test("generated recommendations persist with generation metadata and dedupe keys", () => {
  const db = createDatabase();
  db.prepare(
    `INSERT INTO profiles (id, full_name, email, password_hash)
     VALUES (?, ?, ?, ?)`,
  ).run("organizer-1", "Test User", "organizer@example.com", "hash");
  db.prepare(
    `INSERT INTO trips (id, organizer_id, name, budget_min, budget_max, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run("trip-1", "organizer-1", "Test trip", 150, 600, "recommendations_ready");
  db.prepare(
    `INSERT INTO ai_usage (id, trip_id, provider, model, prompt_name, prompt_version, ab_variant,
      prompt_selection, request_fingerprint, score_weights, input_tokens, output_tokens,
      estimated_cost, latency_ms, attempts, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    "usage-1",
    "trip-1",
    "google",
    "gemini-2.5-flash",
    "destination_recommendations",
    1,
    "control",
    "default",
    "fingerprint-1",
    '{"budget":0.3,"date":0.25,"interest":0.25,"feasibility":0.1,"accommodation":0.1}',
    120,
    480,
    0,
    940,
    1,
    "success",
  );

  const insert = db.prepare(
    `INSERT INTO destinations (id, trip_id, name, region, country, description, estimated_budget,
      compatibility_score, activities, accommodation_options, pros, cons, source_notes,
      suitability_explanation, score_breakdown, potential_conflicts, generation_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const [index, destination] of validPayload().destinations.entries()) {
    insert.run(
      `destination-${index + 1}`,
      "trip-1",
      destination.name,
      destination.region,
      destination.country,
      destination.description,
      destination.estimatedCostPerPerson,
      80 + index,
      JSON.stringify(destination.activities),
      JSON.stringify(destination.accommodationOptions),
      JSON.stringify(destination.advantages),
      JSON.stringify(destination.disadvantages),
      "Gemini estimate only; not a live price.",
      destination.suitabilityExplanation,
      JSON.stringify({ score: 80 + index, components: {}, explanation: "Deterministic" }),
      JSON.stringify(destination.potentialConflicts),
      "usage-1",
      "suggested",
    );
  }

  const cached = db
    .prepare(
      `SELECT id FROM ai_usage
       WHERE trip_id = ? AND status = 'success' AND request_fingerprint = ?
       ORDER BY created_at DESC LIMIT 1`,
    )
    .get("trip-1", "fingerprint-1");
  assert.equal(cached.id, "usage-1");
  assert.equal(
    db.prepare("SELECT COUNT(*) AS count FROM destinations WHERE generation_id = ?")
      .get("usage-1").count,
    5,
  );
  const joined = db
    .prepare(
      `SELECT u.prompt_version, u.ab_variant, u.input_tokens, u.latency_ms, d.name
       FROM destinations d JOIN ai_usage u ON u.id = d.generation_id
       WHERE d.trip_id = ? ORDER BY d.compatibility_score DESC LIMIT 1`,
    )
    .get("trip-1");
  assert.equal(joined.prompt_version, 1);
  assert.equal(joined.ab_variant, "control");
  assert.equal(joined.input_tokens, 120);
  assert.equal(joined.latency_ms, 940);

  db.close();
});
