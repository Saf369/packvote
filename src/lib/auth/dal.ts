import "server-only";

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";

import { getDb } from "@/lib/db";
import {
  aiUsage,
  destinations,
  invitations,
  participants,
  preferences,
  trips,
  votes,
  type Trip,
} from "@/lib/db/schema";
import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import { buildComparisonRows } from "@/lib/shortlist/comparison.mjs";
import type { ComparisonRow } from "@/lib/shortlist/types";
import type {
  RecommendationDashboardData,
  RecommendationGeneration,
  RecommendationRecord,
} from "@/lib/ai/types";
import { tripStatusLabel } from "@/lib/trips/status";

export type CurrentUser = SessionUser;

export type OrganizerTrip = {
  id: string;
  name: string;
  status: string;
  participantCount: number;
};

export type EditableTrip = {
  id: string;
  name: string;
  description: string;
  startingLocation: string;
  budgetMin: number;
  budgetMax: number;
  startDate: string | null;
  endDate: string | null;
  participantLimit: number;
  preferredDestinations: string[];
  additionalRequirements: string;
  status: string;
  archivedAt: string | null;
};

export type TripSummary = EditableTrip & {
  updatedAt: string;
  joinedParticipants: number;
  completedSurveys: number;
  pendingSurveys: number;
};

export type DashboardData = {
  totalTrips: number;
  activeTrips: number;
  totalParticipants: number;
  pendingSurveys: number;
  completedSurveys: number;
  recentTrips: TripSummary[];
};

export type TripDetails = TripSummary & {
  createdAt: string;
  organizer: CurrentUser;
  invitedParticipants: number;
  destinationCount: number;
  recommendationStatus: string;
  recommendationDetail: string;
  votingStatus: string;
  votingDetail: string;
};

export type ParticipantInvitationState =
  | "active"
  | "expired"
  | "revoked"
  | "none";

export type ParticipantRecord = {
  id: string;
  name: string;
  email: string | null;
  status: "invited" | "joined" | "declined";
  joinedAt: string | null;
  invitationId: string | null;
  invitationExpiresAt: string | null;
  invitationState: ParticipantInvitationState;
};

export type PreferenceParticipantRecord = {
  id: string;
  name: string;
  email: string | null;
  joinedAt: string | null;
  preferenceStatus: "submitted" | "draft" | "none";
  submittedAt: string | null;
  updatedAt: string | null;
};

export type PreferenceDashboardData = {
  tripId: string;
  tripName: string;
  tripStatus: string;
  archivedAt: string | null;
  closedAt: string | null;
  total: number;
  submitted: number;
  pending: number;
  participants: PreferenceParticipantRecord[];
};

type TripWithParticipants = Trip & {
  participants: Array<{
    id: string;
    status: string;
    joinedAt: string | null;
    hasSubmittedPreferences: boolean;
  }>;
};

function joinedParticipants(trip: TripWithParticipants) {
  return trip.participants.filter((participant) => participant.status === "joined");
}

function surveyCounts(trip: TripWithParticipants) {
  const joined = joinedParticipants(trip);
  const completed = joined.filter(
    (participant) => participant.hasSubmittedPreferences,
  ).length;
  return {
    joinedParticipants: joined.length,
    completedSurveys: completed,
    pendingSurveys: joined.length - completed,
  };
}

function toEditableTrip(trip: Trip): EditableTrip {
  return {
    id: trip.id,
    name: trip.name,
    description: trip.description,
    startingLocation: trip.startingLocation,
    budgetMin: Number(trip.budgetMin),
    budgetMax: Number(trip.budgetMax),
    startDate: trip.startDate,
    endDate: trip.endDate,
    participantLimit: trip.participantLimit,
    preferredDestinations: trip.preferredDestinations ?? [],
    additionalRequirements: trip.additionalRequirements,
    status: trip.status,
    archivedAt: trip.archivedAt,
  };
}

function toSummary(trip: TripWithParticipants): TripSummary {
  return {
    ...toEditableTrip(trip),
    updatedAt: trip.updatedAt,
    ...surveyCounts(trip),
  };
}

async function loadOrganizerTrips(
  organizerId: string,
  tripId?: string,
): Promise<TripWithParticipants[]> {
  const db = await getDb();
  const filter = tripId
    ? and(eq(trips.organizerId, organizerId), eq(trips.id, tripId))
    : eq(trips.organizerId, organizerId);
  const rows = await db
    .select()
    .from(trips)
    .where(filter)
    .orderBy(desc(trips.updatedAt));

  if (rows.length === 0) return [];

  const tripIds = rows.map((row) => row.id);
  const participantRows = await db
    .select()
    .from(participants)
    .where(inArray(participants.tripId, tripIds));
  const preferenceRows = participantRows.length
    ? await db
        .select({
          participantId: preferences.participantId,
          status: preferences.status,
        })
        .from(preferences)
        .where(
          inArray(
            preferences.participantId,
            participantRows.map((participant) => participant.id),
          ),
        )
    : [];
  const submittedPreferences = new Set(
    preferenceRows
      .filter((row) => row.status === "submitted")
      .map((row) => row.participantId),
  );

  return rows.map((row) => ({
    ...row,
    participants: participantRows
      .filter((participant) => participant.tripId === row.id)
      .map((participant) => ({
        id: participant.id,
        status: participant.status,
        joinedAt: participant.joinedAt,
        hasSubmittedPreferences: submittedPreferences.has(participant.id),
      })),
  }));
}

/** Verifies the D1 session on every call; never trusts a client-supplied user id. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  return getSessionUser();
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Server-side ownership check independent of any database policy layer. */
export async function requireOrganizerTrip(tripId: string): Promise<{
  id: string;
  name: string;
  status: string;
  archivedAt: string | null;
  preferencesClosedAt: string | null;
  shortlistPublishedAt: string | null;
  shortlistPublishedBy: string | null;
  shortlistVersion: number;
  participantLimit: number;
  startingLocation: string;
  budgetMin: number;
  budgetMax: number;
  startDate: string | null;
  endDate: string | null;
  preferredDestinations: string[];
  additionalRequirements: string;
}> {
  const user = await requireUser();
  if (!isValidUuid(tripId)) notFound();

  const db = await getDb();
  const rows = await db
    .select({
      id: trips.id,
      name: trips.name,
      status: trips.status,
      archivedAt: trips.archivedAt,
      preferencesClosedAt: trips.preferencesClosedAt,
      shortlistPublishedAt: trips.shortlistPublishedAt,
      shortlistPublishedBy: trips.shortlistPublishedBy,
      shortlistVersion: trips.shortlistVersion,
      participantLimit: trips.participantLimit,
      startingLocation: trips.startingLocation,
      budgetMin: trips.budgetMin,
      budgetMax: trips.budgetMax,
      startDate: trips.startDate,
      endDate: trips.endDate,
      preferredDestinations: trips.preferredDestinations,
      additionalRequirements: trips.additionalRequirements,
    })
    .from(trips)
    .where(and(eq(trips.id, tripId), eq(trips.organizerId, user.id)))
    .limit(1);

  const trip = rows[0];
  if (!trip) notFound();
  return trip;
}

/** Organizer-scoped participant and invitation rows for the trip workspace. */
export const getTripParticipants = cache(
  async (tripId: string): Promise<ParticipantRecord[]> => {
    const trip = await requireOrganizerTrip(tripId);
    const db = await getDb();
    const rows = await db
      .select({
        id: participants.id,
        name: participants.name,
        email: participants.email,
        status: participants.status,
        joinedAt: participants.joinedAt,
        invitationId: invitations.id,
        invitationExpiresAt: invitations.expiresAt,
        invitationRevokedAt: invitations.revokedAt,
      })
      .from(participants)
      .leftJoin(
        invitations,
        and(
          eq(invitations.tokenHash, participants.accessTokenHash),
          eq(invitations.tripId, trip.id),
        ),
      )
      .where(eq(participants.tripId, trip.id))
      .orderBy(desc(participants.joinedAt), participants.name);

    const now = Date.now();
    return rows.map((row) => {
      let invitationState: ParticipantInvitationState = "none";
      if (row.invitationId) {
        if (row.invitationRevokedAt) {
          invitationState = "revoked";
        } else if (
          row.invitationExpiresAt &&
          new Date(row.invitationExpiresAt).getTime() <= now
        ) {
          invitationState = "expired";
        } else {
          invitationState = "active";
        }
      }

      return {
        id: row.id,
        name: row.name,
        email: row.email,
        status: row.status as ParticipantRecord["status"],
        joinedAt: row.joinedAt,
        invitationId: row.invitationId,
        invitationExpiresAt: row.invitationExpiresAt,
        invitationState,
      };
    });
  },
);

/** Organizer-only collection state. Never exposes individual survey answers. */
export const getPreferenceDashboard = cache(
  async (tripId: string): Promise<PreferenceDashboardData> => {
    const trip = await requireOrganizerTrip(tripId);
    const db = await getDb();
    const rows = await db
      .select({
        id: participants.id,
        name: participants.name,
        email: participants.email,
        joinedAt: participants.joinedAt,
        preferenceStatus: preferences.status,
        submittedAt: preferences.submittedAt,
        updatedAt: preferences.updatedAt,
      })
      .from(participants)
      .leftJoin(preferences, eq(preferences.participantId, participants.id))
      .where(
        and(
          eq(participants.tripId, trip.id),
          eq(participants.status, "joined"),
        ),
      )
      .orderBy(participants.name);

    const participantRows: PreferenceParticipantRecord[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      joinedAt: row.joinedAt,
      preferenceStatus:
        row.preferenceStatus === "submitted"
          ? "submitted"
          : row.preferenceStatus === "draft"
            ? "draft"
            : "none",
      submittedAt: row.submittedAt,
      updatedAt: row.updatedAt,
    }));
    const submitted = participantRows.filter(
      (participant) => participant.preferenceStatus === "submitted",
    ).length;

    return {
      tripId: trip.id,
      tripName: trip.name,
      tripStatus: trip.status,
      archivedAt: trip.archivedAt,
      closedAt: trip.preferencesClosedAt,
      total: participantRows.length,
      submitted,
      pending: participantRows.length - submitted,
      participants: participantRows,
    };
  },
);

/** Organizer-only recommendation state. Aggregate metadata only; no survey answers. */
export const getRecommendationDashboard = cache(
  async (tripId: string): Promise<RecommendationDashboardData> => {
    const trip = await requireOrganizerTrip(tripId);
    const db = await getDb();
    const [participantRows, destinationRows, generationRows] = await Promise.all([
      db
        .select({ status: preferences.status })
        .from(participants)
        .leftJoin(preferences, eq(preferences.participantId, participants.id))
        .where(
          and(eq(participants.tripId, trip.id), eq(participants.status, "joined")),
        ),
      db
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
          scoreBreakdown: destinations.scoreBreakdown,
          potentialConflicts: destinations.potentialConflicts,
          status: destinations.status,
          acceptedAt: destinations.acceptedAt,
          publishedAt: destinations.publishedAt,
          manual: destinations.manual,
          generatedAt: aiUsage.createdAt,
          promptVersion: aiUsage.promptVersion,
          promptVariant: aiUsage.abVariant,
          model: aiUsage.model,
        })
        .from(destinations)
        .leftJoin(aiUsage, eq(destinations.generationId, aiUsage.id))
        .where(eq(destinations.tripId, trip.id))
        .orderBy(desc(destinations.compatibilityScore), destinations.name),
      db
        .select({
          id: aiUsage.id,
          status: aiUsage.status,
          promptName: aiUsage.promptName,
          promptVersion: aiUsage.promptVersion,
          promptVariant: aiUsage.abVariant,
          promptSelection: aiUsage.promptSelection,
          model: aiUsage.model,
          inputTokens: aiUsage.inputTokens,
          outputTokens: aiUsage.outputTokens,
          estimatedCost: aiUsage.estimatedCost,
          latencyMs: aiUsage.latencyMs,
          attempts: aiUsage.attempts,
          errorMessage: aiUsage.errorMessage,
          createdAt: aiUsage.createdAt,
          destinationCount: sql<number>`count(${destinations.id})`,
        })
        .from(aiUsage)
        .leftJoin(destinations, eq(destinations.generationId, aiUsage.id))
        .where(eq(aiUsage.tripId, trip.id))
        .groupBy(aiUsage.id)
        .orderBy(desc(aiUsage.createdAt))
        .limit(1),
    ]);

    const submitted = participantRows.filter(
      (row) => row.status === "submitted",
    ).length;
    const total = participantRows.length;
    const complete = total > 0 && submitted === total;
    const closed = Boolean(trip.preferencesClosedAt);
    const lockedLifecycle = trip.status === "voting" || trip.status === "completed";
    const canGenerate =
      !trip.archivedAt &&
      !lockedLifecycle &&
      !trip.shortlistPublishedAt &&
      submitted > 0 &&
      (complete || closed);

    let reason = "Ready to generate recommendations.";
    if (trip.archivedAt) reason = "Unarchive this trip before generating recommendations.";
    else if (lockedLifecycle) reason = "Voting has started; open a new round before regenerating.";
    else if (trip.shortlistPublishedAt) reason = "Unpublish the shortlist before regenerating destinations.";
    else if (submitted === 0) reason = "No submitted preferences are available yet.";
    else if (!complete && !closed) {
      reason = `${total - submitted} traveler${total - submitted === 1 ? "" : "s"} still need to submit, or close collection.`;
    }

    const recommendations: RecommendationRecord[] = destinationRows.map((row) => ({
      id: row.id,
      name: row.name,
      region: row.region,
      country: row.country,
      description: row.description,
      estimatedCostPerPerson: Number(row.estimatedBudget),
      activities: row.activities ?? [],
      accommodationOptions: row.accommodationOptions ?? [],
      advantages: row.pros ?? [],
      disadvantages: row.cons ?? [],
      potentialConflicts: row.potentialConflicts ?? [],
      suitabilityExplanation: row.suitabilityExplanation,
      compatibilityScore: Number(row.compatibilityScore),
      scoreBreakdown: (row.scoreBreakdown ?? null) as RecommendationRecord["scoreBreakdown"],
      status: row.status,
      acceptedAt: row.acceptedAt,
      publishedAt: row.publishedAt,
      isManual: Boolean(row.manual),
      generatedAt: row.generatedAt ?? null,
      promptVersion: row.promptVersion ?? null,
      promptVariant: row.promptVariant ?? null,
      model: row.model ?? null,
    }));

    const latestRow = generationRows[0];
    const latestGeneration: RecommendationGeneration | null = latestRow
      ? {
          id: latestRow.id,
          status: latestRow.status,
          promptName: latestRow.promptName,
          promptVersion: latestRow.promptVersion,
          promptVariant: latestRow.promptVariant,
          promptSelection: latestRow.promptSelection,
          model: latestRow.model,
          inputTokens: latestRow.inputTokens,
          outputTokens: latestRow.outputTokens,
          estimatedCost: Number(latestRow.estimatedCost),
          latencyMs: latestRow.latencyMs,
          attempts: latestRow.attempts,
          errorMessage: latestRow.errorMessage,
          createdAt: latestRow.createdAt,
          destinationCount: Number(latestRow.destinationCount),
        }
      : null;

    return {
      tripId: trip.id,
      tripName: trip.name,
      tripStatus: trip.status,
      archivedAt: trip.archivedAt,
      startingLocation: trip.startingLocation,
      readiness: {
        canGenerate,
        complete,
        closed,
        submitted,
        total,
        reason,
      },
      recommendations,
      acceptedCount: recommendations.filter((item) => item.acceptedAt).length,
      shortlist: {
        publishedAt: trip.shortlistPublishedAt,
        publishedBy: trip.shortlistPublishedBy,
        version: trip.shortlistVersion,
        publishedCount: recommendations.filter((item) => item.publishedAt).length,
      },
      latestGeneration,
    };
  },
);

/** Organizer-only comparison projection; rejected candidates are excluded. */
export const getOrganizerComparison = cache(
  async (
    tripId: string,
  ): Promise<{
    tripId: string;
    tripName: string;
    tripStatus: string;
    archivedAt: string | null;
    destinations: ComparisonRow[];
    shortlist: {
      publishedAt: string | null;
      publishedBy: string | null;
      version: number;
      publishedCount: number;
    };
  }> => {
    const dashboard = await getRecommendationDashboard(tripId);
    return {
      tripId: dashboard.tripId,
      tripName: dashboard.tripName,
      tripStatus: dashboard.tripStatus,
      archivedAt: dashboard.archivedAt,
      shortlist: dashboard.shortlist,
      destinations: buildComparisonRows(
        dashboard.recommendations.filter((item) => item.status !== "rejected"),
      ),
    };
  },
);

export async function getEditableTrip(tripId: string): Promise<EditableTrip> {
  const user = await requireUser();
  if (!isValidUuid(tripId)) notFound();

  const rows = await loadOrganizerTrips(user.id, tripId);
  const trip = rows[0];
  if (!trip) notFound();
  return toEditableTrip(trip);
}

export const getOrganizerTrips = cache(
  async (): Promise<OrganizerTrip[]> => {
    const user = await requireUser();
    const rows = await loadOrganizerTrips(user.id);
    return rows.map((trip) => ({
      id: trip.id,
      name: trip.name,
      status: trip.status,
      participantCount: trip.participants.length,
    }));
  },
);

export const getDashboardData = cache(async (): Promise<DashboardData> => {
  const user = await requireUser();
  const tripsWithParticipants = await loadOrganizerTrips(user.id);
  const summary = tripsWithParticipants.map(toSummary);
  const visible = summary.filter((trip) => !trip.archivedAt);
  const active = visible.filter(
    (trip) => trip.status !== "completed" && trip.status !== "cancelled",
  );

  return {
    totalTrips: summary.length,
    activeTrips: active.length,
    totalParticipants: visible.reduce(
      (total, trip) => total + trip.joinedParticipants,
      0,
    ),
    pendingSurveys: visible.reduce((total, trip) => total + trip.pendingSurveys, 0),
    completedSurveys: visible.reduce(
      (total, trip) => total + trip.completedSurveys,
      0,
    ),
    recentTrips: summary.slice(0, 6),
  };
});

export const getTripDetails = cache(
  async (tripId: string): Promise<TripDetails> => {
    const user = await requireUser();
    if (!isValidUuid(tripId)) notFound();

    const rows = await loadOrganizerTrips(user.id, tripId);
    const trip = rows[0];
    if (!trip) notFound();

    const db = await getDb();
    const [destinationRows, voteRows, aiRows] = await Promise.all([
      db
        .select({
          id: destinations.id,
          status: destinations.status,
          acceptedAt: destinations.acceptedAt,
        })
        .from(destinations)
        .where(eq(destinations.tripId, tripId)),
      db
        .select({ id: votes.id, participantId: votes.participantId })
        .from(votes)
        .innerJoin(
          destinations,
          eq(votes.destinationId, destinations.id),
        )
        .where(eq(destinations.tripId, tripId)),
      db
        .select({
          status: aiUsage.status,
          errorMessage: aiUsage.errorMessage,
          abVariant: aiUsage.abVariant,
          promptVersion: aiUsage.promptVersion,
        })
        .from(aiUsage)
        .where(eq(aiUsage.tripId, tripId))
        .orderBy(desc(aiUsage.createdAt))
        .limit(1),
    ]);

    const summary = toSummary(trip);
    const latestRun = aiRows[0];
    const acceptedCount = destinationRows.filter((row) => row.acceptedAt).length;
    const voters = new Set(voteRows.map((vote) => vote.participantId)).size;

    let recommendationStatus = "Not started";
    let recommendationDetail = "No recommendation round has been generated yet.";
    if (destinationRows.length > 0) {
      recommendationStatus = "Ready to review";
      recommendationDetail = `${destinationRows.length} destination${
        destinationRows.length === 1 ? "" : "s"
      } available · prompt v${latestRun?.promptVersion ?? 1} · ${
        latestRun?.abVariant ?? "control"
      }${acceptedCount > 0 ? ` · ${acceptedCount} accepted` : ""}.`;
    } else if (latestRun?.status === "success") {
      recommendationStatus = "Processing";
      recommendationDetail =
        "Generation succeeded, but no destination has been stored yet.";
    } else if (latestRun?.status === "failed") {
      recommendationStatus = "Needs attention";
      recommendationDetail = "The last generation attempt failed. Try again after setup.";
    } else if (trip.status === "analyzing") {
      recommendationStatus = "In progress";
      recommendationDetail = "Preferences are being analyzed.";
    }

    let votingStatus = "Not started";
    let votingDetail = "Voting has not opened for this trip.";
    if (trip.status === "completed") {
      votingStatus = "Closed";
      votingDetail = `${voters} participant${voters === 1 ? "" : "s"} cast a vote.`;
    } else if (voteRows.length > 0 || trip.status === "voting") {
      votingStatus = trip.status === "voting" ? "Open" : "Started";
      votingDetail = `${voters} of ${summary.joinedParticipants} joined participant${
        summary.joinedParticipants === 1 ? "" : "s"
      } voted.`;
    }

    return {
      ...summary,
      createdAt: trip.createdAt,
      organizer: user,
      invitedParticipants: trip.participants.filter(
        (participant) => participant.status === "invited",
      ).length,
      destinationCount: destinationRows.length,
      recommendationStatus,
      recommendationDetail,
      votingStatus,
      votingDetail,
    };
  },
);

export function formatTripStatus(status: string) {
  return tripStatusLabel(status);
}

function isValidUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}
