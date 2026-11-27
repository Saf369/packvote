import "server-only";

import { cache } from "react";
import { notFound, redirect } from "next/navigation";

import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { tripStatusLabel } from "@/lib/trips/status";

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
};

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

type ParticipantRow = {
  id: string;
  status: string;
  joined_at: string | null;
  preferences?: Array<{ id: string }> | null;
};

type TripRow = {
  id: string;
  name: string;
  description: string | null;
  starting_location: string | null;
  budget_min: number | string;
  budget_max: number | string;
  start_date: string | null;
  end_date: string | null;
  participant_limit: number;
  preferred_destinations: string[] | null;
  additional_requirements: string | null;
  status: string;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  participants?: ParticipantRow[] | null;
  destinations?: Array<{ id: string; status: string }> | null;
  votes?: Array<{ id: string; participant_id: string }> | null;
  ai_usage?: Array<{ id: string; status: string }> | null;
};

function joinedParticipants(trip: TripRow): ParticipantRow[] {
  return (trip.participants ?? []).filter(
    (participant) => participant.status === "joined",
  );
}

function surveyCounts(trip: TripRow) {
  const joined = joinedParticipants(trip);
  const completed = joined.filter(
    (participant) => (participant.preferences?.length ?? 0) > 0,
  ).length;
  return {
    joinedParticipants: joined.length,
    completedSurveys: completed,
    pendingSurveys: joined.length - completed,
  };
}

function toEditableTrip(trip: TripRow): EditableTrip {
  return {
    id: trip.id,
    name: trip.name,
    description: trip.description ?? "",
    startingLocation: trip.starting_location ?? "",
    budgetMin: Number(trip.budget_min ?? 0),
    budgetMax: Number(trip.budget_max ?? 0),
    startDate: trip.start_date,
    endDate: trip.end_date,
    participantLimit: trip.participant_limit,
    preferredDestinations: trip.preferred_destinations ?? [],
    additionalRequirements: trip.additional_requirements ?? "",
    status: trip.status,
    archivedAt: trip.archived_at,
  };
}

function toSummary(trip: TripRow): TripSummary {
  return {
    ...toEditableTrip(trip),
    updatedAt: trip.updated_at,
    ...surveyCounts(trip),
  };
}

const tripSelect = `
  id, name, description, starting_location, budget_min, budget_max,
  start_date, end_date, participant_limit, preferred_destinations,
  additional_requirements, status, archived_at, created_at, updated_at,
  participants(id, status, joined_at, preferences(id))
`;

/** Verifies the JWT on every call; never trusts the cookie's user object. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!hasSupabaseEnv()) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims?.sub) return null;

  const userId = data.claims.sub;
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, email, avatar_url")
    .eq("id", userId)
    .maybeSingle();

  if (profileError || !profile) {
    return {
      id: userId,
      email: String(data.claims.email ?? ""),
      fullName: String(data.claims.full_name ?? "Traveler"),
      avatarUrl: null,
    };
  }

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    avatarUrl: profile.avatar_url,
  };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Server-side ownership check independent of RLS. */
export async function requireOrganizerTrip(tripId: string): Promise<{
  id: string;
  name: string;
  status: string;
  archivedAt: string | null;
}> {
  const user = await requireUser();

  if (!isValidUuid(tripId)) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .select("id, name, status, archived_at")
    .eq("id", tripId)
    .eq("organizer_id", user.id)
    .maybeSingle();

  if (error || !data) notFound();
  return {
    id: data.id,
    name: data.name,
    status: data.status,
    archivedAt: data.archived_at,
  };
}

export async function getEditableTrip(tripId: string): Promise<EditableTrip> {
  const user = await requireUser();
  if (!isValidUuid(tripId)) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .select(tripSelect)
    .eq("id", tripId)
    .eq("organizer_id", user.id)
    .maybeSingle();

  if (error || !data) notFound();
  return toEditableTrip(data as unknown as TripRow);
}

export const getOrganizerTrips = cache(
  async (): Promise<OrganizerTrip[]> => {
    const user = await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("trips")
      .select("id, name, status, participants(count)")
      .eq("organizer_id", user.id)
      .order("updated_at", { ascending: false });

    if (error || !data) return [];

    return data.map((trip) => ({
      id: trip.id,
      name: trip.name,
      status: trip.status,
      participantCount: Array.isArray(trip.participants)
        ? (trip.participants[0]?.count ?? 0)
        : 0,
    }));
  },
);

export const getDashboardData = cache(async (): Promise<DashboardData> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .select(tripSelect)
    .eq("organizer_id", user.id)
    .order("updated_at", { ascending: false });

  if (error || !data) {
    return {
      totalTrips: 0,
      activeTrips: 0,
      totalParticipants: 0,
      pendingSurveys: 0,
      completedSurveys: 0,
      recentTrips: [],
    };
  }

  const trips = (data as unknown as TripRow[]).map(toSummary);
  const visible = trips.filter((trip) => !trip.archivedAt);
  const active = visible.filter(
    (trip) => trip.status !== "completed" && trip.status !== "cancelled",
  );

  return {
    totalTrips: trips.length,
    activeTrips: active.length,
    totalParticipants: visible.reduce(
      (total, trip) => total + trip.joinedParticipants,
      0,
    ),
    pendingSurveys: visible.reduce(
      (total, trip) => total + trip.pendingSurveys,
      0,
    ),
    completedSurveys: visible.reduce(
      (total, trip) => total + trip.completedSurveys,
      0,
    ),
    recentTrips: trips.slice(0, 6),
  };
});

export const getTripDetails = cache(
  async (tripId: string): Promise<TripDetails> => {
    const user = await requireUser();
    if (!isValidUuid(tripId)) notFound();

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("trips")
      .select(`${tripSelect}, destinations(id, status), votes(id, participant_id), ai_usage(id, status)`)
      .eq("id", tripId)
      .eq("organizer_id", user.id)
      .maybeSingle();

    if (error || !data) notFound();

    const trip = data as unknown as TripRow;
    const summary = toSummary(trip);
    const destinations = trip.destinations ?? [];
    const votes = trip.votes ?? [];
    const aiUsage = trip.ai_usage ?? [];
    const successfulRuns = aiUsage.filter((run) => run.status === "success");
    const failedRuns = aiUsage.filter((run) => run.status === "failed");
    const voters = new Set(votes.map((vote) => vote.participant_id)).size;

    let recommendationStatus = "Not started";
    let recommendationDetail = "No recommendation round has been generated yet.";
    if (destinations.length > 0) {
      recommendationStatus = "Ready to review";
      recommendationDetail = `${destinations.length} destination${
        destinations.length === 1 ? "" : "s"
      } available for the group.`;
    } else if (successfulRuns.length > 0) {
      recommendationStatus = "Processing";
      recommendationDetail = "Generation succeeded, but no destination has been stored yet.";
    } else if (failedRuns.length > 0) {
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
    } else if (votes.length > 0 || trip.status === "voting") {
      votingStatus = trip.status === "voting" ? "Open" : "Started";
      votingDetail = `${voters} of ${summary.joinedParticipants} joined participant${
        summary.joinedParticipants === 1 ? "" : "s"
      } voted.`;
    }

    return {
      ...summary,
      createdAt: trip.created_at,
      organizer: user,
      invitedParticipants: (trip.participants ?? []).filter(
        (participant) => participant.status === "invited",
      ).length,
      destinationCount: destinations.length,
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
