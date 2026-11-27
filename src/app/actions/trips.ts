"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireOrganizerTrip, requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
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
  if (normalized.includes("not authorized") || normalized.includes("insufficient")) {
    return "Only the trip organizer can manage this trip.";
  }
  if (normalized.includes("duplicate")) {
    return "A trip with those details already exists. Try a different name.";
  }
  if (normalized.includes("violates check constraint")) {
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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .insert({
      organizer_id: user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      starting_location: parsed.data.startingLocation,
      budget_min: parsed.data.budgetMin,
      budget_max: parsed.data.budgetMax,
      start_date: parsed.data.startDate,
      end_date: parsed.data.endDate,
      participant_limit: parsed.data.participantLimit,
      preferred_destinations: parsed.data.preferredDestinations,
      additional_requirements: parsed.data.additionalRequirements,
      status: "draft",
    })
    .select("id")
    .single();

  if (error || !data) {
    return errorState(friendlyTripError(error?.message ?? "Unknown error"), {
      values,
    });
  }

  revalidateTrip(data.id);
  redirect(`/trips/${data.id}`);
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

  const supabase = await createClient();
  const { error } = await supabase
    .from("trips")
    .update({
      name: parsed.data.name,
      description: parsed.data.description,
      starting_location: parsed.data.startingLocation,
      budget_min: parsed.data.budgetMin,
      budget_max: parsed.data.budgetMax,
      start_date: parsed.data.startDate,
      end_date: parsed.data.endDate,
      participant_limit: parsed.data.participantLimit,
      preferred_destinations: parsed.data.preferredDestinations,
      additional_requirements: parsed.data.additionalRequirements,
    })
    .eq("id", tripId)
    .eq("organizer_id", user.id);

  if (error) {
    return errorState(friendlyTripError(error.message), { values });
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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .delete()
    .eq("id", tripId)
    .eq("organizer_id", user.id)
    .select("id");

  if (error) return errorState(friendlyTripError(error.message));
  if (!data?.length) {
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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", tripId)
    .eq("organizer_id", user.id)
    .select("id");

  if (error) return errorState(friendlyTripError(error.message));
  if (!data?.length) {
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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .update({ archived_at: null })
    .eq("id", tripId)
    .eq("organizer_id", user.id)
    .select("id");

  if (error) return errorState(friendlyTripError(error.message));
  if (!data?.length) {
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

  if (!parsed.success) {
    return errorState("Choose a valid trip status.");
  }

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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.tripId)
    .eq("organizer_id", user.id)
    .select("id");

  if (error) return errorState(friendlyTripError(error.message));
  if (!data?.length) {
    return errorState("Only the trip organizer can change this trip's status.");
  }

  revalidateTrip(parsed.data.tripId);
  return successState("Trip status updated.");
}
