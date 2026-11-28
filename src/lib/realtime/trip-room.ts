import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

import type {
  PreferenceProgressPayload,
  RoomEvent,
  RoomEventType,
  ShortlistEventPayload,
} from "./types";

export async function getTripRoom(tripId: string) {
  const { env } = await getCloudflareContext({ async: true });
  if (!env.TRIP_ROOM) {
    throw new Error("Durable Object binding `TRIP_ROOM` is not configured.");
  }
  return env.TRIP_ROOM.getByName(tripId);
}

/**
 * Call only after the permanent D1 mutation has succeeded. The event id lets
 * the room suppress duplicate broadcasts from retried server actions.
 */
export async function publishTripEvent(
  tripId: string,
  type: RoomEventType,
  payload: Record<string, unknown> = {},
) {
  const event: RoomEvent = {
    id: crypto.randomUUID(),
    type,
    tripId,
    occurredAt: new Date().toISOString(),
    payload,
  };
  const room = await getTripRoom(tripId);
  return room.publish(event);
}

/** Broadcast only aggregate counts; never include survey answers or private values. */
export const notifyPreferencesProgress = (
  tripId: string,
  progress: PreferenceProgressPayload,
) => publishTripEvent(tripId, "preferences_progress", { ...progress });

export const notifyPreferenceCollectionClosed = (tripId: string) =>
  publishTripEvent(tripId, "preferences_closed", {});

export const notifyPreferenceCollectionReopened = (tripId: string) =>
  publishTripEvent(tripId, "preferences_reopened", {});

export const notifyVoteCast = (tripId: string, participantId: string) =>
  publishTripEvent(tripId, "vote_cast", { participantId });

export const notifyVotingClosed = (tripId: string) =>
  publishTripEvent(tripId, "voting_closed", {});

export const notifyDestinationSelected = (tripId: string, destinationId: string) =>
  publishTripEvent(tripId, "destination_selected", { destinationId });

export const notifyShortlistPublished = (
  tripId: string,
  payload: ShortlistEventPayload,
) => publishTripEvent(tripId, "shortlist_published", payload);

export const notifyShortlistUpdated = (
  tripId: string,
  payload: ShortlistEventPayload,
) => publishTripEvent(tripId, "shortlist_updated", payload);

export const notifyParticipantJoined = (
  tripId: string,
  participantId: string,
  displayName: string,
) =>
  publishTripEvent(tripId, "participant_joined", {
    participantId,
    displayName,
  });

export const notifyParticipantLeft = (tripId: string, participantId: string) =>
  publishTripEvent(tripId, "participant_left", { participantId });
