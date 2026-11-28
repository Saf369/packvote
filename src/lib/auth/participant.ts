import "server-only";

import { and, desc, eq, isNotNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { sha256Hex } from "@/lib/auth/crypto";
import { getDb } from "@/lib/db";
import { destinations, participants, preferences, trips } from "@/lib/db/schema";
import { toParticipantDestination } from "@/lib/shortlist/comparison.mjs";
import type { ParticipantShortlist } from "@/lib/shortlist/types";
import type { PreferenceRecord } from "@/lib/preferences/types";

export const PARTICIPANT_COOKIE = "packvote_participant";

/** Reads the opaque invite token from an HttpOnly cookie. */
export async function getParticipantToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(PARTICIPANT_COOKIE)?.value ?? null;
}

async function authorizedParticipant(token: string, tripId: string) {
  const tokenHash = await sha256Hex(token);
  const db = await getDb();
  const rows = await db
    .select({
      id: participants.id,
      tripId: participants.tripId,
      name: participants.name,
    })
    .from(participants)
    .where(
      and(
        eq(participants.accessTokenHash, tokenHash),
        eq(participants.tripId, tripId),
        eq(participants.status, "joined"),
      ),
    )
    .limit(1);

  const participant = rows[0];
  if (!participant || participant.tripId !== tripId) return null;
  return participant;
}

export async function requireParticipantContext(tripId: string) {
  if (!isValidUuid(tripId)) notFound();

  const token = await getParticipantToken();
  if (!token) notFound();

  const participant = await authorizedParticipant(token, tripId);
  if (!participant) notFound();

  const db = await getDb();
  const tripRows = await db
    .select({
      id: trips.id,
      name: trips.name,
      description: trips.description,
      status: trips.status,
      archivedAt: trips.archivedAt,
      preferencesClosedAt: trips.preferencesClosedAt,
      shortlistPublishedAt: trips.shortlistPublishedAt,
      shortlistVersion: trips.shortlistVersion,
    })
    .from(trips)
    .where(eq(trips.id, tripId))
    .limit(1);

  const trip = tripRows[0];
  if (!trip) notFound();

  return {
    token,
    participantId: participant.id,
    participantName: participant.name,
    trip,
  };
}

/** Participant-scoped preference state for the survey page. */
export async function getParticipantPreferences(tripId: string): Promise<{
  participantId: string;
  participantName: string;
  trip: {
    id: string;
    name: string;
    description: string;
    status: string;
    preferencesClosedAt: string | null;
  };
  preference: PreferenceRecord | null;
}> {
  const context = await requireParticipantContext(tripId);
  const db = await getDb();
  const rows = await db
    .select({
      id: preferences.id,
      status: preferences.status,
      submittedAt: preferences.submittedAt,
      updatedAt: preferences.updatedAt,
      budget: preferences.budget,
      availableFrom: preferences.availableFrom,
      availableTo: preferences.availableTo,
      preferredDestinations: preferences.preferredDestinations,
      interests: preferences.interests,
      accommodationPreferences: preferences.accommodationPreferences,
      foodPreferences: preferences.foodPreferences,
      transportationPreferences: preferences.transportationPreferences,
      additionalRequirements: preferences.additionalRequirements,
      specialRequirements: preferences.specialRequirements,
      additionalComments: preferences.additionalComments,
    })
    .from(preferences)
    .where(eq(preferences.participantId, context.participantId))
    .limit(1);

  const row = rows[0];
  return {
    participantId: context.participantId,
    participantName: context.participantName,
    trip: context.trip,
    preference: row
      ? {
          ...row,
          status: row.status as PreferenceRecord["status"],
          budget: Number(row.budget),
        }
      : null,
  };
}

/** Participant-only published shortlist. Returns null until the organizer publishes. */
export async function getParticipantShortlist(
  tripId: string,
): Promise<ParticipantShortlist | null> {
  const context = await requireParticipantContext(tripId);
  if (!context.trip.shortlistPublishedAt || context.trip.archivedAt) return null;

  const db = await getDb();
  const rows = await db
    .select({
      id: destinations.id,
      name: destinations.name,
      region: destinations.region,
      country: destinations.country,
      description: destinations.description,
      estimatedBudget: destinations.estimatedBudget,
      compatibilityScore: destinations.compatibilityScore,
      activities: destinations.activities,
      accommodationOptions: destinations.accommodationOptions,
      pros: destinations.pros,
      cons: destinations.cons,
      suitabilityExplanation: destinations.suitabilityExplanation,
      publishedAt: destinations.publishedAt,
    })
    .from(destinations)
    .where(
      and(
        eq(destinations.tripId, tripId),
        eq(destinations.status, "shortlisted"),
        isNotNull(destinations.publishedAt),
      ),
    )
    .orderBy(desc(destinations.compatibilityScore), destinations.name);

  return {
    tripName: context.trip.name,
    publishedAt: context.trip.shortlistPublishedAt,
    version: context.trip.shortlistVersion,
    destinations: rows.map(toParticipantDestination),
  };
}

/** Backwards-compatible token-based read; also restricted to published rows. */
export async function getParticipantDestinations(token: string, tripId: string) {
  const participant = await authorizedParticipant(token, tripId);
  if (!participant) return [];

  const db = await getDb();
  const tripRows = await db
    .select({ publishedAt: trips.shortlistPublishedAt, archivedAt: trips.archivedAt })
    .from(trips)
    .where(eq(trips.id, tripId))
    .limit(1);
  const trip = tripRows[0];
  if (!trip?.publishedAt || trip.archivedAt) return [];

  const rows = await db
    .select({
      id: destinations.id,
      name: destinations.name,
      region: destinations.region,
      country: destinations.country,
      description: destinations.description,
      estimatedBudget: destinations.estimatedBudget,
      compatibilityScore: destinations.compatibilityScore,
      activities: destinations.activities,
      accommodationOptions: destinations.accommodationOptions,
      pros: destinations.pros,
      cons: destinations.cons,
      suitabilityExplanation: destinations.suitabilityExplanation,
      publishedAt: destinations.publishedAt,
    })
    .from(destinations)
    .where(
      and(
        eq(destinations.tripId, tripId),
        eq(destinations.status, "shortlisted"),
        isNotNull(destinations.publishedAt),
      ),
    )
    .orderBy(desc(destinations.compatibilityScore));
  return rows.map(toParticipantDestination);
}

function isValidUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}
