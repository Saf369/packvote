"use server";

import type { BatchItem } from "drizzle-orm/batch";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireOrganizerTrip, requireUser } from "@/lib/auth/dal";
import { createGeminiModelClient } from "@/lib/ai/client";
import {
  estimateRequestCost,
  readAiConfig,
} from "@/lib/ai/config.mjs";
import { DEFAULT_SCORE_WEIGHTS } from "@/lib/ai/constants.mjs";
import { aggregatePreferences } from "@/lib/ai/aggregate.mjs";
import {
  AiQuotaError,
  AiResponseError,
  classifyAiError,
  runGeneration,
} from "@/lib/ai/generate.mjs";
import { stableFingerprint } from "@/lib/ai/hash.mjs";
import { buildPrompt, resolvePrompt } from "@/lib/ai/prompts";
import { calculateCompatibility } from "@/lib/ai/scoring.mjs";
import type { AiConfig, RecommendationState } from "@/lib/ai/types";
import { getDb } from "@/lib/db";
import {
  notifyShortlistPublished,
  notifyShortlistUpdated,
} from "@/lib/realtime/trip-room";
import {
  nextShortlistState,
  shortlistEventPayload,
} from "@/lib/shortlist/state.mjs";
import {
  parseManualDestinationForm,
  toManualCandidate,
} from "@/lib/shortlist/validation.mjs";
import {
  aiUsage,
  destinations,
  participants,
  preferences,
  trips,
} from "@/lib/db/schema";

function isValidUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function errorState(
  message: string,
  fieldErrors?: Record<string, string>,
): RecommendationState {
  return fieldErrors ? { status: "error", message, fieldErrors } : { status: "error", message };
}

function successState(
  message: string,
  options: Partial<Pick<RecommendationState, "generatedCount" | "reused">> = {},
): RecommendationState {
  return { status: "success", message, ...options };
}

function revalidateRecommendationPaths(tripId: string) {
  revalidatePath("/dashboard");
  revalidatePath(`/trips/${tripId}`);
  revalidatePath(`/trips/${tripId}/recommendations`);
  revalidatePath(`/trips/${tripId}/compare`);
  revalidatePath(`/trips/${tripId}/voting`);
  revalidatePath(`/trip/${tripId}`);
}

type EditableTrip = {
  archivedAt: string | null;
  status: string;
};

function editableTripError(trip: EditableTrip) {
  if (trip.archivedAt) return "Unarchive this trip before changing the shortlist.";
  if (trip.status === "voting" || trip.status === "completed") {
    return "Voting has started; the shortlist can no longer change.";
  }
  return null;
}

async function countPublishedDestinations(tripId: string) {
  const db = await getDb();
  const rows = await db
    .select({ id: destinations.id })
    .from(destinations)
    .where(
      and(
        eq(destinations.tripId, tripId),
        eq(destinations.status, "shortlisted"),
        isNotNull(destinations.publishedAt),
      ),
    );
  return rows.length;
}

/** D1 is permanent; the Durable Object broadcast is best-effort and aggregate-only. */
async function broadcastShortlistChange(
  tripId: string,
  transition: { eventType: string | null; version: number; published: boolean },
  destinationCount: number,
) {
  if (!transition.eventType) return;
  const payload = shortlistEventPayload({
    version: transition.version,
    destinationCount,
    published: transition.published,
  });
  try {
    if (transition.eventType === "shortlist_published") {
      await notifyShortlistPublished(tripId, payload);
    } else {
      await notifyShortlistUpdated(tripId, payload);
    }
  } catch {
    // Presence delivery is advisory; D1 remains the source of truth.
  }
}

function friendlyGenerationError(error: unknown) {
  const normalized = classifyAiError(error);
  if (normalized instanceof AiQuotaError) {
    return "Gemini is rate-limited or out of quota. Please try again later.";
  }
  if (normalized instanceof AiResponseError) {
    return "Gemini returned an unexpected format. No recommendations were stored.";
  }
  if (normalized.status === 401 || normalized.status === 403) {
    return "The Gemini API key is missing, invalid, or lacks access.";
  }
  if (normalized.retryable) {
    return "Gemini is temporarily unavailable after the allowed retries.";
  }
  return "Recommendation generation failed. No changes were stored.";
}

export async function generateRecommendationsAction(
  _previous: RecommendationState,
  formData: FormData,
): Promise<RecommendationState> {
  const rawTripId = formData.get("tripId");
  if (typeof rawTripId !== "string" || !isValidUuid(rawTripId)) {
    return errorState("Invalid trip.");
  }
  const tripId = rawTripId;

  const trip = await requireOrganizerTrip(tripId);
  if (trip.archivedAt) {
    return errorState("Unarchive this trip before generating recommendations.");
  }
  if (trip.status === "voting" || trip.status === "completed") {
    return errorState("Voting has started. Open a new round before regenerating.");
  }
  if (trip.shortlistPublishedAt) {
    return errorState("Unpublish the shortlist before regenerating destinations.");
  }
  if (!["collecting", "analyzing", "recommendations_ready"].includes(trip.status)) {
    return errorState("Open preference collection before generating recommendations.");
  }

  const db = await getDb();
  const [joinedRows, submittedRows] = await Promise.all([
    db
      .select({ id: participants.id, status: preferences.status })
      .from(participants)
      .leftJoin(preferences, eq(preferences.participantId, participants.id))
      .where(
        and(eq(participants.tripId, tripId), eq(participants.status, "joined")),
      ),
    db
      .select({
        id: participants.id,
        budget: preferences.budget,
        availableFrom: preferences.availableFrom,
        availableTo: preferences.availableTo,
        preferredDestinations: preferences.preferredDestinations,
        interests: preferences.interests,
        accommodationPreferences: preferences.accommodationPreferences,
        foodPreferences: preferences.foodPreferences,
        transportationPreferences: preferences.transportationPreferences,
        specialRequirements: preferences.specialRequirements,
        additionalComments: preferences.additionalComments,
        status: preferences.status,
      })
      .from(preferences)
      .innerJoin(participants, eq(participants.id, preferences.participantId))
      .where(and(eq(participants.tripId, tripId), eq(preferences.status, "submitted"))),
  ]);

  const submitted = submittedRows.length;
  const total = joinedRows.length;
  const complete = total > 0 && submitted === total;
  const closed = Boolean(trip.preferencesClosedAt);
  if (submitted === 0) {
    return errorState("No submitted preferences are available yet.");
  }
  if (!complete && !closed) {
    return errorState(
      `${total - submitted} traveler${total - submitted === 1 ? "" : "s"} still need to submit, or close collection.`,
    );
  }

  let config;
  try {
    config = readAiConfig(process.env) as AiConfig;
  } catch {
    return errorState("AI scoring configuration is invalid. Check the environment variables.");
  }
  if (!config.apiKey) {
    return errorState("Gemini is not configured. Add the server-side GEMINI_API_KEY secret.");
  }

  let prompt;
  let promptText;
  let aggregation;
  try {
    aggregation = aggregatePreferences({ trip, preferences: submittedRows });
    prompt = await resolvePrompt(db, config, tripId);
    promptText = buildPrompt(prompt, aggregation);
  } catch {
    return errorState("The recommendation prompt is not configured correctly.");
  }

  const fingerprint = stableFingerprint({
    aggregation: aggregation.fingerprint,
    promptId: prompt.id,
    model: config.model,
    weights: config.weights,
  });
  const force = formData.get("force") === "true";

  if (!force) {
    const cached = await db
      .select({ id: aiUsage.id, promptVersion: aiUsage.promptVersion, abVariant: aiUsage.abVariant })
      .from(aiUsage)
      .where(
        and(
          eq(aiUsage.tripId, tripId),
          eq(aiUsage.status, "success"),
          eq(aiUsage.requestFingerprint, fingerprint),
        ),
      )
      .orderBy(desc(aiUsage.createdAt))
      .limit(1);
    if (cached[0]) {
      const existing = await db
        .select({ id: destinations.id })
        .from(destinations)
        .where(eq(destinations.generationId, cached[0].id));
      if (existing.length === 5) {
        revalidateRecommendationPaths(tripId);
        return successState(
          `Reused the existing ${config.model} shortlist (prompt v${cached[0].promptVersion}/${cached[0].abVariant}). Nothing was charged.`,
          { generatedCount: 5, reused: true },
        );
      }
    }
  }

  const usageId = crypto.randomUUID();
  await db.insert(aiUsage).values({
    id: usageId,
    tripId,
    provider: "google",
    model: config.model,
    promptName: config.promptName,
    promptVersion: prompt.version,
    abVariant: prompt.variant,
    promptSelection: prompt.selection,
    requestFingerprint: fingerprint,
    scoreWeights: config.weights,
    status: "pending",
  });

  let result;
  try {
    result = await runGeneration({
      modelClient: createGeminiModelClient(config),
      prompt: promptText,
      config,
      maxAttempts: config.maxAttempts,
    });
  } catch (error) {
    const normalized = classifyAiError(error);
    await db
      .update(aiUsage)
      .set({
        status: "failed",
        errorMessage: friendlyGenerationError(error),
        latencyMs: Number((normalized as { latencyMs?: number }).latencyMs) || 0,
        attempts: Number((normalized as { attempts?: number }).attempts) || 1,
        inputTokens: 0,
        outputTokens: 0,
      })
      .where(eq(aiUsage.id, usageId));
    revalidateRecommendationPaths(tripId);
    return errorState(friendlyGenerationError(error));
  }

  const scored = result.data.destinations.map((candidate) => ({
    candidate,
    scoring: calculateCompatibility(aggregation, candidate, config.weights),
  }));
  const uniqueNames = new Set(
    scored.map((item) => item.candidate.name.trim().toLowerCase()),
  );
  if (uniqueNames.size !== scored.length) {
    await db
      .update(aiUsage)
      .set({
        status: "failed",
        errorMessage: "Gemini returned duplicate destinations.",
        latencyMs: result.latencyMs,
        attempts: result.attempts,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
      })
      .where(eq(aiUsage.id, usageId));
    revalidateRecommendationPaths(tripId);
    return errorState("Gemini returned duplicate destinations. No changes were stored.");
  }

  const estimatedCost = estimateRequestCost(config, result.usage);
  const now = new Date().toISOString();
  const inserts = scored.map(({ candidate, scoring }) =>
    db.insert(destinations).values({
      id: crypto.randomUUID(),
      tripId,
      name: candidate.name,
      region: candidate.region,
      country: candidate.country,
      description: candidate.description,
      estimatedBudget: candidate.estimatedCostPerPerson,
      compatibilityScore: scoring.score,
      activities: candidate.activities,
      accommodationOptions: candidate.accommodationOptions,
      pros: candidate.advantages,
      cons: candidate.disadvantages,
      sourceNotes: "Gemini estimate only; not a live price.",
      suitabilityExplanation: candidate.suitabilityExplanation,
      scoreBreakdown: {
        score: scoring.score,
        components: scoring.components,
        explanation: scoring.explanation,
      },
      potentialConflicts: candidate.potentialConflicts,
      generationId: usageId,
      status: "suggested",
      createdAt: now,
      updatedAt: now,
    }),
  );

  const batch: BatchItem<"sqlite">[] = [
    db
      .delete(destinations)
      .where(and(eq(destinations.tripId, tripId), isNotNull(destinations.generationId))),
    ...inserts,
    db
      .update(aiUsage)
      .set({
        status: "success",
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        estimatedCost,
        latencyMs: result.latencyMs,
        attempts: result.attempts,
      })
      .where(eq(aiUsage.id, usageId)),
  ];
  if (trip.status === "collecting") {
    batch.push(
      db.update(trips).set({ status: "analyzing" }).where(eq(trips.id, tripId)),
    );
  }
  if (trip.status !== "recommendations_ready") {
    batch.push(
      db
        .update(trips)
        .set({ status: "recommendations_ready" })
        .where(eq(trips.id, tripId)),
    );
  }

  try {
    await db.batch(batch as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);
  } catch {
    await db
      .update(aiUsage)
      .set({
        status: "failed",
        errorMessage: "Recommendations could not be stored.",
        latencyMs: result.latencyMs,
        attempts: result.attempts,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
      })
      .where(eq(aiUsage.id, usageId));
    revalidateRecommendationPaths(tripId);
    return errorState("Recommendations could not be stored. Please try again.");
  }

  revalidateRecommendationPaths(tripId);
  return successState(
    `Generated ${scored.length} destinations with ${config.model} (prompt v${prompt.version}/${prompt.variant}).`,
    { generatedCount: scored.length, reused: false },
  );
}

function readDestinationForm(formData: FormData) {
  const rawTripId = formData.get("tripId");
  const rawDestinationId = formData.get("destinationId");
  if (
    typeof rawTripId !== "string" ||
    !isValidUuid(rawTripId) ||
    typeof rawDestinationId !== "string" ||
    !isValidUuid(rawDestinationId)
  ) {
    return null;
  }
  return { tripId: rawTripId, destinationId: rawDestinationId };
}

export async function setRecommendationAcceptanceAction(
  _previous: RecommendationState,
  formData: FormData,
): Promise<RecommendationState> {
  const ids = readDestinationForm(formData);
  if (!ids) return errorState("Invalid recommendation.");

  const user = await requireUser();
  const trip = await requireOrganizerTrip(ids.tripId);
  const guardError = editableTripError(trip);
  if (guardError) return errorState(guardError);

  const accept = formData.get("intent") !== "unaccept";
  const db = await getDb();
  const existing = await db
    .select({
      id: destinations.id,
      status: destinations.status,
      acceptedAt: destinations.acceptedAt,
    })
    .from(destinations)
    .where(
      and(eq(destinations.id, ids.destinationId), eq(destinations.tripId, ids.tripId)),
    )
    .limit(1);
  if (!existing[0]) return errorState("Recommendation not found for this trip.");
  if (existing[0].status === "rejected") {
    return errorState("Restore this destination before shortlisting it again.");
  }

  if (accept && existing[0].acceptedAt) {
    return successState("This destination is already on the shortlist.");
  }
  if (!accept && !existing[0].acceptedAt) {
    return successState("This destination is not on the shortlist.");
  }

  const now = new Date().toISOString();
  const transition = nextShortlistState(trip, {
    action: "edit",
    userId: user.id,
    now,
  });
  const batch: BatchItem<"sqlite">[] = [
    db
      .update(destinations)
      .set(
        accept
          ? {
              status: "shortlisted",
              acceptedAt: now,
              acceptedBy: user.id,
              publishedAt: transition.published ? now : null,
            }
          : {
              status: "suggested",
              acceptedAt: null,
              acceptedBy: null,
              publishedAt: null,
            },
      )
      .where(eq(destinations.id, ids.destinationId)),
  ];
  if (transition.eventType) {
    batch.push(
      db
        .update(trips)
        .set({ shortlistVersion: transition.version })
        .where(eq(trips.id, ids.tripId)),
    );
  }
  await db.batch(batch as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);

  await broadcastShortlistChange(
    ids.tripId,
    transition,
    await countPublishedDestinations(ids.tripId),
  );
  revalidateRecommendationPaths(ids.tripId);
  return successState(
    accept
      ? "Destination added to the shortlist."
      : "Destination removed from the shortlist.",
  );
}

export async function removeRecommendationAction(
  _previous: RecommendationState,
  formData: FormData,
): Promise<RecommendationState> {
  const ids = readDestinationForm(formData);
  if (!ids) return errorState("Invalid recommendation.");

  const user = await requireUser();
  const trip = await requireOrganizerTrip(ids.tripId);
  const guardError = editableTripError(trip);
  if (guardError) return errorState(guardError);

  const db = await getDb();
  const existing = await db
    .select({ id: destinations.id, status: destinations.status })
    .from(destinations)
    .where(
      and(eq(destinations.id, ids.destinationId), eq(destinations.tripId, ids.tripId)),
    )
    .limit(1);
  if (!existing[0]) return errorState("Recommendation not found for this trip.");
  if (existing[0].status === "rejected") {
    return successState("This destination is already removed.");
  }

  const transition = nextShortlistState(trip, {
    action: "edit",
    userId: user.id,
    now: new Date().toISOString(),
  });
  const batch: BatchItem<"sqlite">[] = [
    db
      .update(destinations)
      .set({
        status: "rejected",
        acceptedAt: null,
        acceptedBy: null,
        publishedAt: null,
      })
      .where(eq(destinations.id, ids.destinationId)),
  ];
  if (transition.eventType) {
    batch.push(
      db
        .update(trips)
        .set({ shortlistVersion: transition.version })
        .where(eq(trips.id, ids.tripId)),
    );
  }
  await db.batch(batch as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);

  await broadcastShortlistChange(
    ids.tripId,
    transition,
    await countPublishedDestinations(ids.tripId),
  );
  revalidateRecommendationPaths(ids.tripId);
  return successState("Destination removed from comparison.");
}

export async function restoreRecommendationAction(
  _previous: RecommendationState,
  formData: FormData,
): Promise<RecommendationState> {
  const ids = readDestinationForm(formData);
  if (!ids) return errorState("Invalid recommendation.");

  const user = await requireUser();
  const trip = await requireOrganizerTrip(ids.tripId);
  const guardError = editableTripError(trip);
  if (guardError) return errorState(guardError);

  const db = await getDb();
  const existing = await db
    .select({ id: destinations.id, status: destinations.status })
    .from(destinations)
    .where(
      and(eq(destinations.id, ids.destinationId), eq(destinations.tripId, ids.tripId)),
    )
    .limit(1);
  if (!existing[0]) return errorState("Recommendation not found for this trip.");
  if (existing[0].status !== "rejected") {
    return successState("This destination is already available.");
  }

  const transition = nextShortlistState(trip, {
    action: "edit",
    userId: user.id,
    now: new Date().toISOString(),
  });
  const batch: BatchItem<"sqlite">[] = [
    db
      .update(destinations)
      .set({
        status: "suggested",
        acceptedAt: null,
        acceptedBy: null,
        publishedAt: null,
      })
      .where(eq(destinations.id, ids.destinationId)),
  ];
  if (transition.eventType) {
    batch.push(
      db
        .update(trips)
        .set({ shortlistVersion: transition.version })
        .where(eq(trips.id, ids.tripId)),
    );
  }
  await db.batch(batch as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);

  await broadcastShortlistChange(
    ids.tripId,
    transition,
    await countPublishedDestinations(ids.tripId),
  );
  revalidateRecommendationPaths(ids.tripId);
  return successState("Destination restored for review.");
}

export async function publishShortlistAction(
  _previous: RecommendationState,
  formData: FormData,
): Promise<RecommendationState> {
  const rawTripId = formData.get("tripId");
  if (typeof rawTripId !== "string" || !isValidUuid(rawTripId)) {
    return errorState("Invalid trip.");
  }

  const user = await requireUser();
  const trip = await requireOrganizerTrip(rawTripId);
  const guardError = editableTripError(trip);
  if (guardError) return errorState(guardError);

  const db = await getDb();
  const shortlisted = await db
    .select({ id: destinations.id })
    .from(destinations)
    .where(
      and(
        eq(destinations.tripId, rawTripId),
        eq(destinations.status, "shortlisted"),
      ),
    );
  if (shortlisted.length === 0) {
    return errorState("Shortlist at least one destination before publishing.");
  }

  const now = new Date().toISOString();
  const transition = nextShortlistState(trip, {
    action: "publish",
    userId: user.id,
    now,
  });
  const batch: BatchItem<"sqlite">[] = [
    db
      .update(destinations)
      .set({ publishedAt: null })
      .where(eq(destinations.tripId, rawTripId)),
    ...shortlisted.map((row) =>
      db
        .update(destinations)
        .set({ publishedAt: now })
        .where(eq(destinations.id, row.id)),
    ),
    db
      .update(trips)
      .set({
        shortlistPublishedAt: transition.publishedAt,
        shortlistPublishedBy: transition.publishedBy,
        shortlistVersion: transition.version,
      })
      .where(eq(trips.id, rawTripId)),
  ];
  await db.batch(batch as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);

  await broadcastShortlistChange(rawTripId, transition, shortlisted.length);
  revalidateRecommendationPaths(rawTripId);
  return successState(
    transition.eventType === "shortlist_published"
      ? `Published ${shortlisted.length} destination${shortlisted.length === 1 ? "" : "s"} to participants.`
      : `Updated the published shortlist (${shortlisted.length} destination${shortlisted.length === 1 ? "" : "s"}).`,
  );
}

export async function unpublishShortlistAction(
  _previous: RecommendationState,
  formData: FormData,
): Promise<RecommendationState> {
  const rawTripId = formData.get("tripId");
  if (typeof rawTripId !== "string" || !isValidUuid(rawTripId)) {
    return errorState("Invalid trip.");
  }

  const user = await requireUser();
  const trip = await requireOrganizerTrip(rawTripId);
  const guardError = editableTripError(trip);
  if (guardError) return errorState(guardError);
  if (!trip.shortlistPublishedAt) {
    return successState("The shortlist is not published.");
  }

  const transition = nextShortlistState(trip, {
    action: "unpublish",
    userId: user.id,
    now: new Date().toISOString(),
  });
  const db = await getDb();
  await db.batch([
    db
      .update(destinations)
      .set({ publishedAt: null })
      .where(eq(destinations.tripId, rawTripId)),
    db
      .update(trips)
      .set({
        shortlistPublishedAt: null,
        shortlistPublishedBy: null,
        shortlistVersion: transition.version,
      })
      .where(eq(trips.id, rawTripId)),
  ] as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);

  await broadcastShortlistChange(rawTripId, transition, 0);
  revalidateRecommendationPaths(rawTripId);
  return successState("Shortlist unpublished. Participants can no longer see it.");
}

export async function addManualDestinationAction(
  _previous: RecommendationState,
  formData: FormData,
): Promise<RecommendationState> {
  const rawTripId = formData.get("tripId");
  if (typeof rawTripId !== "string" || !isValidUuid(rawTripId)) {
    return errorState("Invalid trip.");
  }

  const parsed = parseManualDestinationForm(formData);
  if (!parsed.success) {
    return errorState("Check the highlighted fields.", parsed.errors);
  }

  const user = await requireUser();
  const trip = await requireOrganizerTrip(rawTripId);
  const guardError = editableTripError(trip);
  if (guardError) return errorState(guardError);

  const db = await getDb();
  const submittedRows = await db
    .select({
      budget: preferences.budget,
      availableFrom: preferences.availableFrom,
      availableTo: preferences.availableTo,
      preferredDestinations: preferences.preferredDestinations,
      interests: preferences.interests,
      accommodationPreferences: preferences.accommodationPreferences,
      foodPreferences: preferences.foodPreferences,
      transportationPreferences: preferences.transportationPreferences,
      specialRequirements: preferences.specialRequirements,
      additionalComments: preferences.additionalComments,
      status: preferences.status,
    })
    .from(preferences)
    .innerJoin(participants, eq(participants.id, preferences.participantId))
    .where(and(eq(participants.tripId, rawTripId), eq(preferences.status, "submitted")));

  const aggregation = aggregatePreferences({ trip, preferences: submittedRows });
  let weights: Record<string, number> = { ...DEFAULT_SCORE_WEIGHTS };
  try {
    weights = readAiConfig(process.env).weights;
  } catch {
    // Deterministic scoring still works with the documented default weights.
  }

  const candidate = toManualCandidate(parsed.data);
  const scoring = calculateCompatibility(aggregation, candidate, weights);
  const now = new Date().toISOString();
  const transition = nextShortlistState(trip, {
    action: "edit",
    userId: user.id,
    now,
  });
  const batch: BatchItem<"sqlite">[] = [
    db.insert(destinations).values({
      id: crypto.randomUUID(),
      tripId: rawTripId,
      name: candidate.name,
      region: candidate.region,
      country: candidate.country,
      description: candidate.description,
      estimatedBudget: candidate.estimatedCostPerPerson,
      compatibilityScore: scoring.score,
      activities: candidate.activities,
      accommodationOptions: candidate.accommodationOptions,
      pros: candidate.advantages,
      cons: candidate.disadvantages,
      sourceNotes: "Organizer-added estimate; not a live price.",
      suitabilityExplanation: candidate.suitabilityExplanation,
      scoreBreakdown: {
        score: scoring.score,
        components: scoring.components,
        explanation: scoring.explanation,
      },
      potentialConflicts: candidate.potentialConflicts,
      generationId: null,
      acceptedAt: now,
      acceptedBy: user.id,
      publishedAt: transition.published ? now : null,
      manual: true,
      status: "shortlisted",
      createdAt: now,
      updatedAt: now,
    }),
  ];
  if (transition.eventType) {
    batch.push(
      db
        .update(trips)
        .set({ shortlistVersion: transition.version })
        .where(eq(trips.id, rawTripId)),
    );
  }
  await db.batch(batch as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);

  await broadcastShortlistChange(
    rawTripId,
    transition,
    await countPublishedDestinations(rawTripId),
  );
  revalidateRecommendationPaths(rawTripId);
  return successState(
    `Added ${candidate.name} to the shortlist with a deterministic score of ${scoring.score}/100.`,
  );
}
