"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireOrganizerTrip } from "@/lib/auth/dal";
import { requireParticipantContext } from "@/lib/auth/participant";
import { getDb } from "@/lib/db";
import { participants, preferences, trips } from "@/lib/db/schema";
import {
  initialPreferenceCollectionState,
  type PreferenceCollectionState,
  type PreferenceFormValues,
  type PreferenceState,
} from "@/lib/preferences/types";
import {
  parsePreferenceFormData,
  preferenceDraftSchema,
  preferenceSubmissionSchema,
  toPreferenceFieldErrors,
} from "@/lib/preferences/validation.mjs";
import {
  notifyPreferenceCollectionClosed,
  notifyPreferenceCollectionReopened,
  notifyPreferencesProgress,
} from "@/lib/realtime/trip-room";

const MAX_STEP = 4;

function isValidUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function errorState(
  message: string,
  options?: Pick<PreferenceState, "errors" | "values" | "closed">,
): PreferenceState {
  return { status: "error", message, ...options };
}

function friendlyPreferenceError(message: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes("preference collection is closed")) {
    return "Preference collection is closed. Ask the organizer to reopen it.";
  }
  if (normalized.includes("invalid preference submission state")) {
    return "This preference record is incomplete. Please review and submit again.";
  }
  if (normalized.includes("check constraint failed")) {
    return "One or more answers are not valid. Review the highlighted fields and try again.";
  }
  if (normalized.includes("unique constraint failed")) {
    return "Your preferences were already saved. Refresh the page to continue.";
  }
  return "Something went wrong while saving. Please try again.";
}

function revalidatePreferencePaths(tripId: string) {
  revalidatePath("/dashboard");
  revalidatePath(`/trips/${tripId}`);
  revalidatePath(`/trips/${tripId}/preferences`);
  revalidatePath(`/trip/${tripId}`);
  revalidatePath(`/trip/${tripId}/preferences`);
}

async function getProgress(tripId: string) {
  const db = await getDb();
  const rows = await db
    .select({ id: participants.id, status: preferences.status })
    .from(participants)
    .leftJoin(preferences, eq(preferences.participantId, participants.id))
    .where(and(eq(participants.tripId, tripId), eq(participants.status, "joined")));

  const submitted = rows.filter((row) => row.status === "submitted").length;
  return { submitted, total: rows.length, pending: rows.length - submitted };
}

/** D1 is permanent; the room broadcast is best-effort and aggregate-only. */
async function broadcastProgress(tripId: string) {
  try {
    await notifyPreferencesProgress(tripId, await getProgress(tripId));
  } catch {
    // A Durable Object outage must not undo a committed preference write.
  }
}

async function broadcastCollectionChange(
  tripId: string,
  type: "closed" | "reopened",
) {
  try {
    if (type === "closed") {
      await notifyPreferenceCollectionClosed(tripId);
    } else {
      await notifyPreferenceCollectionReopened(tripId);
    }
  } catch {
    // Presence delivery is advisory; D1 remains the source of truth.
  }
}

function readStep(formData: FormData) {
  const raw = formData.get("advanceTo");
  if (typeof raw !== "string" || raw === "") return undefined;
  const step = Number(raw);
  return Number.isInteger(step) && step >= 0 && step <= MAX_STEP
    ? step
    : undefined;
}

/**
 * Saves a draft or submits the complete survey for the cookie-verified
 * participant only. The client never supplies a participant id.
 */
export async function savePreferencesAction(
  _previous: PreferenceState,
  formData: FormData,
): Promise<PreferenceState> {
  const tripId = formData.get("tripId");
  if (typeof tripId !== "string" || !isValidUuid(tripId)) {
    return errorState("Invalid trip.");
  }

  const context = await requireParticipantContext(tripId);
  const rawValues = parsePreferenceFormData(formData);
  const intent = formData.get("intent") === "submit" ? "submit" : "draft";
  const nextStep = readStep(formData);

  if (context.trip.preferencesClosedAt) {
    return errorState(
      "Preference collection is closed. Ask the organizer to reopen it.",
      { values: rawValues, closed: true },
    );
  }

  const parsed =
    intent === "submit"
      ? preferenceSubmissionSchema.safeParse(rawValues)
      : preferenceDraftSchema.safeParse(rawValues);
  if (!parsed.success) {
    return errorState("Check the highlighted fields.", {
      errors: toPreferenceFieldErrors(parsed.error),
      values: rawValues,
    });
  }

  const values = parsed.data as PreferenceFormValues;
  const now = new Date().toISOString();
  const submitted = intent === "submit";
  const record = {
    id: crypto.randomUUID(),
    participantId: context.participantId,
    budget: values.budget === "" ? 0 : Number(values.budget),
    availableFrom: values.availableFrom || null,
    availableTo: values.availableTo || null,
    preferredDestinations: values.preferredDestinations,
    interests: values.interests,
    accommodationPreferences: values.accommodationPreferences,
    foodPreferences: values.foodPreferences,
    transportationPreferences: values.transportationPreferences,
    additionalRequirements: "",
    specialRequirements: values.specialRequirements,
    additionalComments: values.additionalComments,
    status: submitted ? "submitted" : "draft",
    submittedAt: submitted ? now : null,
    updatedAt: now,
  };

  const db = await getDb();
  try {
    await db
      .insert(preferences)
      .values(record)
      .onConflictDoUpdate({
        target: preferences.participantId,
        set: {
          budget: record.budget,
          availableFrom: record.availableFrom,
          availableTo: record.availableTo,
          preferredDestinations: record.preferredDestinations,
          interests: record.interests,
          accommodationPreferences: record.accommodationPreferences,
          foodPreferences: record.foodPreferences,
          transportationPreferences: record.transportationPreferences,
          additionalRequirements: record.additionalRequirements,
          specialRequirements: record.specialRequirements,
          additionalComments: record.additionalComments,
          status: record.status,
          submittedAt: record.submittedAt,
          updatedAt: record.updatedAt,
        },
      });

    if (values.name) {
      await db
        .update(participants)
        .set({ name: values.name })
        .where(
          and(
            eq(participants.id, context.participantId),
            eq(participants.tripId, tripId),
          ),
        );
    }
  } catch (error) {
    return errorState(
      friendlyPreferenceError(error instanceof Error ? error.message : "Unknown error"),
      { values: rawValues },
    );
  }

  revalidatePreferencePaths(tripId);
  if (submitted) await broadcastProgress(tripId);

  return {
    status: "success",
    message: submitted
      ? "Preferences submitted. Thanks for sharing your plans!"
      : "Draft saved. You can come back any time before collection closes.",
    values,
    savedAt: submitted ? undefined : now,
    submittedAt: submitted ? now : undefined,
    nextStep: submitted ? undefined : nextStep,
    submitted,
  };
}

export async function closePreferenceCollectionAction(
  _previous: PreferenceCollectionState,
  formData: FormData,
): Promise<PreferenceCollectionState> {
  const tripId = formData.get("tripId");
  if (typeof tripId !== "string" || !isValidUuid(tripId)) {
    return { ...initialPreferenceCollectionState, status: "error", message: "Invalid trip." };
  }

  const trip = await requireOrganizerTrip(tripId);
  if (trip.archivedAt) {
    return {
      ...initialPreferenceCollectionState,
      status: "error",
      message: "Unarchive this trip before changing preference collection.",
    };
  }
  if (trip.preferencesClosedAt) {
    return {
      ...initialPreferenceCollectionState,
      status: "success",
      message: "Preference collection is already closed.",
    };
  }

  const db = await getDb();
  await db
    .update(trips)
    .set({ preferencesClosedAt: new Date().toISOString() })
    .where(eq(trips.id, trip.id));

  revalidatePreferencePaths(trip.id);
  await broadcastCollectionChange(trip.id, "closed");
  return {
    ...initialPreferenceCollectionState,
    status: "success",
    message: "Preference collection closed. Travelers can no longer edit answers.",
  };
}

export async function reopenPreferenceCollectionAction(
  _previous: PreferenceCollectionState,
  formData: FormData,
): Promise<PreferenceCollectionState> {
  const tripId = formData.get("tripId");
  if (typeof tripId !== "string" || !isValidUuid(tripId)) {
    return { ...initialPreferenceCollectionState, status: "error", message: "Invalid trip." };
  }

  const trip = await requireOrganizerTrip(tripId);
  if (trip.archivedAt) {
    return {
      ...initialPreferenceCollectionState,
      status: "error",
      message: "Unarchive this trip before changing preference collection.",
    };
  }
  if (!trip.preferencesClosedAt) {
    return {
      ...initialPreferenceCollectionState,
      status: "success",
      message: "Preference collection is already open.",
    };
  }

  const db = await getDb();
  await db
    .update(trips)
    .set({ preferencesClosedAt: null })
    .where(eq(trips.id, trip.id));

  revalidatePreferencePaths(trip.id);
  await broadcastCollectionChange(trip.id, "reopened");
  return {
    ...initialPreferenceCollectionState,
    status: "success",
    message: "Preference collection reopened. Travelers can edit answers again.",
  };
}
