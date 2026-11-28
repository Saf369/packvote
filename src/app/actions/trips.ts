"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireOrganizerTrip, requireUser } from "@/lib/auth/dal";
import { getDb } from "@/lib/db";
import { trips } from "@/lib/db/schema";
import { notifyVotingClosed } from "@/lib/realtime/trip-room";
import { canTransitionTripStatus } from "@/lib/trips/status";
import {
  createTripSchema,
  tripFieldErrors,
  tripStatusActionSchema,
  tripValuesFromFormData,
  updateTripSchema,
  type TripState,
} from "@/lib/trips/validation";

function errorState(
  message: string,
  options?: Pick<TripState, "errors" | "values">,
): TripState {
  return { status: "error", message, ...options };
}

function successState(message: string): TripState {
  return { status: "success", message };
}

function friendlyTripError(message: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid trip status transition")) {
    return "That status change is not allowed at this stage.";
  }
  if (normalized.includes("unarchive this trip")) {
    return "Unarchive the trip before changing its status.";
  }
  if (normalized.includes("unique constraint failed")) {
    return "A trip with those details already exists. Try a different name.";
  }
  if (normalized.includes("check constraint failed")) {
    return "One or more trip values are not valid. Review the form and try again.";
  }
  return "Something went wrong. Please try again.";
}

function revalidateTrip(tripId: string) {
  revalidatePath("/dashboard");
  revalidatePath(`/trips/${tripId}`);
  revalidatePath(`/trips/${tripId}/edit`);
}

export async function createTripAction(
  _previous: TripState,
  formData: FormData,
): Promise<TripState> {
  const user = await requireUser();
  const values = tripValuesFromFormData(formData);
  const parsed = createTripSchema.safeParse(values);

  if (!parsed.success) {
    return errorState("Check the highlighted fields.", {
      errors: tripFieldErrors(parsed.error),
      values,
    });
  }

  const db = await getDb();
  let tripId = "";
  try {
    const inserted = await db
      .insert(trips)
      .values({
        id: crypto.randomUUID(),
        organizerId: user.id,
        name: parsed.data.name,
        description: parsed.data.description,
        startingLocation: parsed.data.startingLocation,
        budgetMin: parsed.data.budgetMin,
        budgetMax: parsed.data.budgetMax,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        participantLimit: parsed.data.participantLimit,
        preferredDestinations: parsed.data.preferredDestinations,
        additionalRequirements: parsed.data.additionalRequirements,
        status: "draft",
      })
      .returning({ id: trips.id });

    tripId = inserted[0]?.id ?? "";
    if (!tripId) return errorState("Could not create the trip.", { values });
  } catch (error) {
    return errorState(friendlyTripError(error instanceof Error ? error.message : "Unknown error"), {
      values,
    });
  }

  revalidateTrip(tripId);
  redirect(`/trips/${tripId}`);
}

export async function updateTripAction(
  _previous: TripState,
  formData: FormData,
): Promise<TripState> {
  const user = await requireUser();
  const tripId = String(formData.get("tripId") ?? "");
  await requireOrganizerTrip(tripId);

  const values = tripValuesFromFormData(formData);
  const parsed = updateTripSchema.safeParse(values);

  if (!parsed.success) {
    return errorState("Check the highlighted fields.", {
      errors: tripFieldErrors(parsed.error),
      values,
    });
  }

  const db = await getDb();
  try {
    const updated = await db
      .update(trips)
      .set({
        name: parsed.data.name,
        description: parsed.data.description,
        startingLocation: parsed.data.startingLocation,
        budgetMin: parsed.data.budgetMin,
        budgetMax: parsed.data.budgetMax,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        participantLimit: parsed.data.participantLimit,
        preferredDestinations: parsed.data.preferredDestinations,
        additionalRequirements: parsed.data.additionalRequirements,
      })
      .where(and(eq(trips.id, tripId), eq(trips.organizerId, user.id)))
      .returning({ id: trips.id });

    if (!updated.length) {
      return errorState("Only the trip organizer can update this trip.", { values });
    }
  } catch (error) {
    return errorState(friendlyTripError(error instanceof Error ? error.message : "Unknown error"), {
      values,
    });
  }

  revalidateTrip(tripId);
  redirect(`/trips/${tripId}`);
}

export async function deleteTripAction(
  _previous: TripState,
  formData: FormData,
): Promise<TripState> {
  const user = await requireUser();
  const tripId = String(formData.get("tripId") ?? "");
  await requireOrganizerTrip(tripId);

  const db = await getDb();
  const deleted = await db
    .delete(trips)
    .where(and(eq(trips.id, tripId), eq(trips.organizerId, user.id)))
    .returning({ id: trips.id });

  if (!deleted.length) {
    return errorState("Only the trip organizer can delete this trip.");
  }

  revalidateTrip(tripId);
  redirect("/dashboard");
}

export async function archiveTripAction(
  _previous: TripState,
  formData: FormData,
): Promise<TripState> {
  const user = await requireUser();
  const tripId = String(formData.get("tripId") ?? "");
  const trip = await requireOrganizerTrip(tripId);
  if (trip.archivedAt) return errorState("This trip is already archived.");

  const db = await getDb();
  const updated = await db
    .update(trips)
    .set({ archivedAt: new Date().toISOString() })
    .where(and(eq(trips.id, tripId), eq(trips.organizerId, user.id)))
    .returning({ id: trips.id });

  if (!updated.length) {
    return errorState("Only the trip organizer can archive this trip.");
  }

  revalidateTrip(tripId);
  return successState("Trip archived. It no longer counts as active.");
}

export async function unarchiveTripAction(
  _previous: TripState,
  formData: FormData,
): Promise<TripState> {
  const user = await requireUser();
  const tripId = String(formData.get("tripId") ?? "");
  const trip = await requireOrganizerTrip(tripId);
  if (!trip.archivedAt) return errorState("This trip is already active.");

  const db = await getDb();
  const updated = await db
    .update(trips)
    .set({ archivedAt: null })
    .where(and(eq(trips.id, tripId), eq(trips.organizerId, user.id)))
    .returning({ id: trips.id });

  if (!updated.length) {
    return errorState("Only the trip organizer can restore this trip.");
  }

  revalidateTrip(tripId);
  return successState("Trip restored to your active workspace.");
}

export async function changeTripStatusAction(
  _previous: TripState,
  formData: FormData,
): Promise<TripState> {
  const user = await requireUser();
  const parsed = tripStatusActionSchema.safeParse({
    tripId: formData.get("tripId"),
    status: formData.get("status"),
  });

  if (!parsed.success) return errorState("Choose a valid trip status.");

  const trip = await requireOrganizerTrip(parsed.data.tripId);
  if (trip.archivedAt) {
    return errorState("Unarchive the trip before changing its status.");
  }

  if (!canTransitionTripStatus(trip.status, parsed.data.status)) {
    return errorState(
      `Cannot move a ${trip.status.replaceAll("_", " ")} trip to ${
        parsed.data.status.replaceAll("_", " ")
      }.`,
    );
  }

  if (trip.status === parsed.data.status) {
    return successState("The trip is already at this status.");
  }

  const db = await getDb();
  try {
    const updated = await db
      .update(trips)
      .set({ status: parsed.data.status })
      .where(and(eq(trips.id, parsed.data.tripId), eq(trips.organizerId, user.id)))
      .returning({ id: trips.id });

    if (!updated.length) {
      return errorState("Only the trip organizer can change this trip's status.");
    }

    // D1 is persisted first; the Durable Object only fans out the live notice.
    if (parsed.data.status === "completed") {
      await notifyVotingClosed(parsed.data.tripId);
    }
  } catch (error) {
    return errorState(friendlyTripError(error instanceof Error ? error.message : "Unknown error"));
  }

  revalidateTrip(parsed.data.tripId);
  return successState("Trip status updated.");
}
