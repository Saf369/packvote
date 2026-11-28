export type RoomRole = "organizer" | "participant";

export type RoomParticipant = {
  connectionId: string;
  userId: string;
  participantId: string | null;
  displayName: string;
  role: RoomRole;
  joinedAt: string;
  lastSeenAt: string;
};

export type RoomEventType =
  | "preferences_progress"
  | "preferences_closed"
  | "preferences_reopened"
  | "vote_cast"
  | "voting_closed"
  | "destination_selected"
  | "shortlist_published"
  | "shortlist_updated"
  | "participant_joined"
  | "participant_left";

export type RoomEvent = {
  id: string;
  type: RoomEventType;
  tripId: string;
  occurredAt: string;
  payload: Record<string, unknown>;
};

/** Aggregate-only payload: private answers are never placed in room events. */
export type PreferenceProgressPayload = {
  submitted: number;
  total: number;
  pending: number;
};

/** Aggregate shortlist state only; never includes private survey answers. */
export type ShortlistEventPayload = {
  version: number;
  destinationCount: number;
  published: boolean;
};

export type RoomOutboundMessage =
  | { type: "presence"; participants: RoomParticipant[] }
  | { type: "event"; event: RoomEvent }
  | { type: "pong" }
  | { type: "error"; message: string };
