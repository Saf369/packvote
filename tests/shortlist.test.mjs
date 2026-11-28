import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import Database from "better-sqlite3";

import { aggregatePreferences } from "../src/lib/ai/aggregate.mjs";
import { calculateCompatibility } from "../src/lib/ai/scoring.mjs";
import {
  buildComparisonRows,
  COMPARISON_DIMENSIONS,
  toParticipantDestination,
} from "../src/lib/shortlist/comparison.mjs";
import {
  nextShortlistState,
  shortlistEventPayload,
} from "../src/lib/shortlist/state.mjs";
import {
  parseManualDestinationForm,
  toManualCandidate,
} from "../src/lib/shortlist/validation.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const NOW = "2026-11-28T12:00:00.000Z";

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

const SUBMITTED = [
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
    specialRequirements: "Private wheelchair note.",
    additionalComments: "Private name is Sam.",
  },
];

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

function manualForm(overrides = {}) {
  const form = new FormData();
  const values = {
    name: "Lisbon",
    region: "Iberia",
    country: "Portugal",
    description: "A walkable city break with strong food options.",
    estimatedCostPerPerson: "420",
    estimatedNightlyCost: "120",
    bestMonths: "5, 9",
    travelComplexity: "medium",
    suitabilityExplanation: "Matches the group's food and city interests.",
    potentialConflicts: "September can be warm.",
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  form.set("activities", "Walking tour\nFood market");
  form.set("advantages", "Walkable centre\nGood transit");
  form.set("disadvantages", "Busy in peak season");
  form.append("accommodationTypes", "Boutique hotel");
  form.append("interestTags", "Food and drink");
  form.append("interestTags", "Museums and history");
  return form;
}

function insertDestination(db, id, name, status, overrides = {}) {
  db.prepare(
    `INSERT INTO destinations
      (id, trip_id, name, region, country, description, estimated_budget,
       compatibility_score, activities, accommodation_options, pros, cons,
       suitability_explanation, score_breakdown, potential_conflicts, status,
       published_at, manual)
     VALUES
      (@id, @tripId, @name, @region, @country, @description, @budget,
       @score, @activities, @accommodation, @pros, @cons,
       @fit, @breakdown, @conflicts, @status, @publishedAt, @manual)`,
  ).run({
    id,
    tripId: "trip-1",
    name,
    region: overrides.region ?? "Region",
    country: overrides.country ?? "Country",
    description: overrides.description ?? "A candidate destination.",
    budget: overrides.budget ?? 300,
    score: overrides.score ?? 80,
    activities: JSON.stringify(["Walking tour"]),
    accommodation: JSON.stringify([{ type: "Boutique hotel", estimatedNightlyCost: 100 }]),
    pros: JSON.stringify(["Walkable"]),
    cons: JSON.stringify(["Busy"]),
    fit: "Matches the group's aggregate preferences.",
    breakdown: JSON.stringify({
      score: 80,
      components: {
        budget: { score: 80, weight: 0.3, detail: "Within the target budget." },
        feasibility: { score: 75, weight: 0.1, detail: "Medium travel complexity." },
      },
      explanation: "Deterministic score.",
    }),
    conflicts: JSON.stringify([]),
    status,
    publishedAt: overrides.publishedAt ?? null,
    manual: overrides.manual ? 1 : 0,
  });
}

function participantDestinations(db) {
  const trip = db
    .prepare("SELECT shortlist_published_at, archived_at FROM trips WHERE id = ?")
    .get("trip-1");
  if (!trip?.shortlist_published_at || trip.archived_at) return [];
  const rows = db
    .prepare(
      `SELECT id, name, region, country, description,
              estimated_budget AS estimatedCostPerPerson,
              compatibility_score AS compatibilityScore,
              activities,
              accommodation_options AS accommodationOptions,
              pros, cons,
              suitability_explanation AS suitabilityExplanation,
              published_at AS publishedAt
       FROM destinations
       WHERE trip_id = ? AND status = 'shortlisted' AND published_at IS NOT NULL
       ORDER BY compatibility_score DESC`,
    )
    .all("trip-1");
  return rows.map(toParticipantDestination);
}

function setPublished(db, id, publishedAt) {
  db.prepare("UPDATE destinations SET published_at = ? WHERE id = ?").run(publishedAt, id);
}

function removeDestination(db, id) {
  setPublished(db, id, null);
  db.prepare(
    "UPDATE destinations SET status = 'rejected', accepted_at = NULL, accepted_by = NULL WHERE id = ?",
  ).run(id);
}

test("manual destinations validate, map to the scorer, and stay estimate-only", () => {
  const parsed = parseManualDestinationForm(manualForm());
  assert.equal(parsed.success, true, JSON.stringify(parsed.errors));
  assert.equal(parsed.data.activities.length, 2);
  assert.deepEqual(parsed.data.interestTags, ["Food and drink", "Museums and history"]);

  const candidate = toManualCandidate(parsed.data);
  assert.equal(candidate.accommodationOptions[0].type, "Boutique hotel");
  assert.equal(candidate.accommodationOptions[0].estimatedNightlyCost, 120);

  const aggregation = aggregatePreferences({ trip: TRIP, preferences: SUBMITTED });
  const first = calculateCompatibility(aggregation, candidate);
  const second = calculateCompatibility(aggregation, candidate);
  assert.deepEqual(first, second);
  assert.ok(first.score >= 0 && first.score <= 100);
  assert.match(first.explanation, /Feasibility/);

  const invalid = parseManualDestinationForm(
    manualForm({ estimatedCostPerPerson: "-5", bestMonths: "13" }),
  );
  assert.equal(invalid.success, false);
  assert.ok(invalid.errors.estimatedCostPerPerson);
  assert.ok(invalid.errors.bestMonths);

  const missingOptions = parseManualDestinationForm(manualForm());
  assert.equal(missingOptions.success, true);
  const stripped = new FormData();
  for (const [key, value] of manualForm()) stripped.set(key, value);
  stripped.delete("accommodationTypes");
  stripped.delete("interestTags");
  stripped.set("accommodationTypes", "Treehouse");
  assert.equal(parseManualDestinationForm(stripped).success, false);
});

test("comparison rows expose every required dimension without private fields", () => {
  const rows = buildComparisonRows([
    {
      id: "d1",
      name: "Lisbon",
      region: "Iberia",
      country: "Portugal",
      description: "City break.",
      status: "shortlisted",
      manual: 1,
      publishedAt: NOW,
      estimatedCostPerPerson: 420,
      compatibilityScore: 88.5,
      activities: ["Food tour"],
      accommodationOptions: [{ type: "Boutique hotel", estimatedNightlyCost: 120 }],
      pros: ["Walkable"],
      cons: ["Busy"],
      suitabilityExplanation: "Good fit.",
      scoreBreakdown: JSON.stringify({
        components: {
          budget: { detail: "Within budget." },
          feasibility: { detail: "Low complexity." },
        },
      }),
    },
  ]);

  assert.deepEqual(COMPARISON_DIMENSIONS, [
    "budget",
    "activities",
    "feasibility",
    "accommodation",
    "compatibility",
    "advantages",
    "disadvantages",
  ]);
  const row = rows[0];
  assert.equal(row.estimatedCostPerPerson, 420);
  assert.equal(row.compatibilityScore, 88.5);
  assert.deepEqual(row.activities, ["Food tour"]);
  assert.deepEqual(row.accommodationOptions, [
    { type: "Boutique hotel", estimatedNightlyCost: 120 },
  ]);
  assert.equal(row.feasibilityDetail, "Low complexity.");
  assert.equal(row.budgetDetail, "Within budget.");
  assert.deepEqual(row.advantages, ["Walkable"]);
  assert.deepEqual(row.disadvantages, ["Busy"]);
  assert.equal(row.isManual, true);
  assert.doesNotMatch(JSON.stringify(row), /specialRequirements/);
  assert.doesNotMatch(JSON.stringify(row), /acceptedBy/);
});

test("publish transitions bump versions and send only aggregate payloads", () => {
  const first = nextShortlistState(
    { publishedAt: null, publishedBy: null, version: 0 },
    { action: "publish", userId: "organizer-1", now: NOW },
  );
  assert.equal(first.eventType, "shortlist_published");
  assert.equal(first.publishedAt, NOW);
  assert.equal(first.publishedBy, "organizer-1");
  assert.equal(first.version, 1);

  const updated = nextShortlistState(
    { publishedAt: NOW, publishedBy: "organizer-1", version: 1 },
    { action: "edit", userId: "organizer-1", now: NOW },
  );
  assert.equal(updated.eventType, "shortlist_updated");
  assert.equal(updated.version, 2);
  assert.equal(updated.published, true);

  const draftEdit = nextShortlistState(
    { publishedAt: null, publishedBy: null, version: 0 },
    { action: "edit", userId: "organizer-1", now: NOW },
  );
  assert.equal(draftEdit.eventType, null);
  assert.equal(draftEdit.version, 0);

  const unpublished = nextShortlistState(
    { publishedAt: NOW, publishedBy: "organizer-1", version: 2 },
    { action: "unpublish", userId: "organizer-1", now: NOW },
  );
  assert.equal(unpublished.eventType, "shortlist_updated");
  assert.equal(unpublished.published, false);
  assert.equal(unpublished.publishedAt, null);

  const payload = shortlistEventPayload({
    version: 2,
    destinationCount: 3,
    published: true,
  });
  assert.deepEqual(payload, { version: 2, destinationCount: 3, published: true });
  assert.doesNotMatch(JSON.stringify(payload), /Lisbon/);
});

test("publish transitions accept the organizer trip row shape used by actions", () => {
  const draft = {
    shortlistPublishedAt: null,
    shortlistPublishedBy: null,
    shortlistVersion: 4,
  };
  const first = nextShortlistState(draft, {
    action: "publish",
    userId: "organizer-1",
    now: NOW,
  });
  assert.equal(first.version, 5);
  assert.equal(first.eventType, "shortlist_published");

  const publishedTrip = {
    shortlistPublishedAt: NOW,
    shortlistPublishedBy: "organizer-1",
    shortlistVersion: 5,
  };
  const rePublish = nextShortlistState(publishedTrip, {
    action: "publish",
    userId: "organizer-1",
    now: NOW,
  });
  assert.equal(rePublish.version, 6);
  assert.equal(rePublish.eventType, "shortlist_updated");

  const liveEdit = nextShortlistState(publishedTrip, {
    action: "edit",
    userId: "organizer-1",
    now: NOW,
  });
  assert.equal(liveEdit.published, true);
  assert.equal(liveEdit.publishedAt, NOW);
  assert.equal(liveEdit.version, 6);
  assert.equal(liveEdit.eventType, "shortlist_updated");

  const unpublish = nextShortlistState(publishedTrip, {
    action: "unpublish",
    userId: "organizer-1",
    now: NOW,
  });
  assert.equal(unpublish.eventType, "shortlist_updated");
  assert.equal(unpublish.published, false);
});

test("publishing, editing, removal, and participant access use only published rows", () => {
  const db = createDatabase();
  db.prepare(
    `INSERT INTO profiles (id, full_name, email, password_hash)
     VALUES (?, ?, ?, ?)`,
  ).run("organizer-1", "Organizer", "organizer@example.com", "hash");
  db.prepare(
    `INSERT INTO trips (id, organizer_id, name, budget_min, budget_max, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run("trip-1", "organizer-1", "Test trip", 150, 600, "recommendations_ready");

  insertDestination(db, "d1", "Lisbon", "shortlisted");
  insertDestination(db, "d2", "Prague", "suggested");
  insertDestination(db, "d3", "Vienna", "shortlisted");
  insertDestination(db, "d4", "Porto", "rejected");

  assert.deepEqual(participantDestinations(db), [], "draft shortlists stay private");

  db.prepare("UPDATE destinations SET published_at = NULL WHERE trip_id = ?").run("trip-1");
  setPublished(db, "d1", NOW);
  setPublished(db, "d3", NOW);
  db.prepare(
    "UPDATE trips SET shortlist_published_at = ?, shortlist_published_by = ?, shortlist_version = 1 WHERE id = ?",
  ).run(NOW, "organizer-1", "trip-1");

  let visible = participantDestinations(db);
  assert.deepEqual(
    visible.map((item) => item.name),
    ["Lisbon", "Vienna"],
  );
  assert.equal(visible[0].publishedAt, NOW);
  for (const key of ["status", "acceptedAt", "acceptedBy", "generationId", "manual"]) {
    assert.equal(key in visible[0], false, `${key} leaked to participants`);
  }

  // Editing a live shortlist: unshortlist one AI row and add one manual row.
  setPublished(db, "d3", null);
  db.prepare("UPDATE destinations SET status = 'suggested' WHERE id = ?").run("d3");
  insertDestination(db, "d5", "Berlin", "shortlisted", {
    publishedAt: NOW,
    manual: true,
    score: 95,
  });
  db.prepare("UPDATE trips SET shortlist_version = 2 WHERE id = ?").run("trip-1");

  visible = participantDestinations(db);
  assert.deepEqual(
    visible.map((item) => item.name),
    ["Berlin", "Lisbon"],
  );

  // Removal must clear published state before changing status.
  removeDestination(db, "d1");
  db.prepare("UPDATE trips SET shortlist_version = 3 WHERE id = ?").run("trip-1");
  assert.deepEqual(
    participantDestinations(db).map((item) => item.name),
    ["Berlin"],
  );

  // Restoring a removed destination returns it to private review only.
  db.prepare("UPDATE destinations SET status = 'suggested' WHERE id = ?").run("d1");
  assert.deepEqual(
    participantDestinations(db).map((item) => item.name),
    ["Berlin"],
  );

  // Unpublishing hides everything again.
  db.prepare("UPDATE destinations SET published_at = NULL WHERE trip_id = ?").run("trip-1");
  db.prepare(
    "UPDATE trips SET shortlist_published_at = NULL, shortlist_published_by = NULL, shortlist_version = 4 WHERE id = ?",
  ).run("trip-1");
  assert.deepEqual(participantDestinations(db), []);

  db.close();
});
