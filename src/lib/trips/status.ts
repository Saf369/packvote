export const TRIP_STATUSES = [
  "draft",
  "collecting",
  "analyzing",
  "recommendations_ready",
  "voting",
  "completed",
  "cancelled",
] as const;

export type TripStatus = (typeof TRIP_STATUSES)[number];

/**
 * The same transition map is encoded in
 * supabase/migrations/0003_trip_management.sql. Server actions check it before
 * writing; the database trigger checks it again against races and direct SQL.
 */
export const ALLOWED_TRIP_TRANSITIONS: Record<TripStatus, readonly TripStatus[]> = {
  draft: ["collecting", "cancelled"],
  collecting: ["analyzing", "cancelled"],
  analyzing: ["recommendations_ready", "collecting", "cancelled"],
  recommendations_ready: ["voting", "analyzing", "cancelled"],
  voting: ["completed", "recommendations_ready", "cancelled"],
  completed: [],
  cancelled: [],
};

export const TRIP_STATUS_LABELS: Record<TripStatus, string> = {
  draft: "Draft",
  collecting: "Collecting",
  analyzing: "Analyzing",
  recommendations_ready: "Recommendations ready",
  voting: "Voting",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function isTripStatus(value: string): value is TripStatus {
  return (TRIP_STATUSES as readonly string[]).includes(value);
}

export function canTransitionTripStatus(from: string, to: string): boolean {
  if (!isTripStatus(from) || !isTripStatus(to)) return false;
  if (from === to) return true;
  return ALLOWED_TRIP_TRANSITIONS[from].includes(to);
}

export function nextTripStatuses(from: string): TripStatus[] {
  return isTripStatus(from) ? [...ALLOWED_TRIP_TRANSITIONS[from]] : [];
}

export function tripStatusLabel(value: string): string {
  return isTripStatus(value) ? TRIP_STATUS_LABELS[value] : value;
}
