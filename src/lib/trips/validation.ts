import { z } from "zod";

import { isTripStatus } from "@/lib/trips/status";

export const TRIP_CATEGORIES = [
  "Beach",
  "City break",
  "Mountains",
  "Countryside",
  "Culture",
  "Food",
  "Nature",
  "Adventure",
  "Wellness",
  "Budget-friendly",
  "Luxury",
  "Family-friendly",
] as const;

export type TripFormValues = {
  name: string;
  description: string;
  startingLocation: string;
  budgetMin: string;
  budgetMax: string;
  startDate: string;
  endDate: string;
  participantLimit: string;
  preferredDestinations: string[];
  additionalRequirements: string;
};

export type TripFieldErrors = Partial<Record<keyof TripFormValues, string[]>>;

export type TripState = {
  status: "idle" | "success" | "error";
  message: string;
  errors?: TripFieldErrors;
  values?: TripFormValues;
};

export const initialTripState: TripState = { status: "idle", message: "" };

function buildTripSchema(allowPastStartDate: boolean) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(2, "Use at least 2 characters.")
        .max(160, "Use 160 characters or fewer."),
      description: z.string().trim().max(2000, "Use 2000 characters or fewer."),
      startingLocation: z
        .string()
        .trim()
        .min(1, "Enter where the group is starting from.")
        .max(160, "Use 160 characters or fewer."),
      budgetMin: z.coerce
        .number({ error: "Enter a minimum budget." })
        .finite("Enter a valid amount.")
        .min(0, "The minimum budget cannot be negative.")
        .max(100000000, "Enter a smaller budget."),
      budgetMax: z.coerce
        .number({ error: "Enter a maximum budget." })
        .finite("Enter a valid amount.")
        .min(0, "The maximum budget cannot be negative.")
        .max(100000000, "Enter a smaller budget."),
      startDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid start date."),
      endDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid end date."),
      participantLimit: z.coerce
        .number({ error: "Enter the maximum number of participants." })
        .int("Use a whole number.")
        .min(1, "Allow at least 1 participant.")
        .max(200, "Allow no more than 200 participants."),
      preferredDestinations: z
        .array(z.string().trim().min(1).max(60))
        .min(1, "Choose at least one destination category.")
        .max(20, "Choose no more than 20 categories."),
      additionalRequirements: z
        .string()
        .trim()
        .max(2000, "Use 2000 characters or fewer."),
    })
    .superRefine((values, ctx) => {
      if (values.budgetMax < values.budgetMin) {
        ctx.addIssue({
          code: "custom",
          path: ["budgetMax"],
          message: "The maximum budget must be at least the minimum budget.",
        });
      }

      const start = parseDateOnly(values.startDate);
      const end = parseDateOnly(values.endDate);

      if (!start) {
        ctx.addIssue({
          code: "custom",
          path: ["startDate"],
          message: "Choose a real calendar date.",
        });
      } else if (
        !allowPastStartDate &&
        values.startDate < new Date().toISOString().slice(0, 10)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["startDate"],
          message: "The start date must be today or later.",
        });
      }

      if (!end) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: "Choose a real calendar date.",
        });
      } else if (start && end.getTime() < start.getTime()) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: "The end date must be on or after the start date.",
        });
      }
    });
}

export const createTripSchema = buildTripSchema(false);
export const updateTripSchema = buildTripSchema(true);

export const tripStatusActionSchema = z.object({
  tripId: z.string().uuid("Invalid trip."),
  status: z
    .string()
    .refine(isTripStatus, "Choose a supported trip status."),
});

export function parseDateOnly(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === value ? date : null;
}

export function tripFieldErrors(error: z.ZodError): TripFieldErrors {
  return z.flattenError(error).fieldErrors as TripFieldErrors;
}

export function tripValuesFromFormData(formData: FormData): TripFormValues {
  return {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    startingLocation: String(formData.get("startingLocation") ?? ""),
    budgetMin: String(formData.get("budgetMin") ?? ""),
    budgetMax: String(formData.get("budgetMax") ?? ""),
    startDate: String(formData.get("startDate") ?? ""),
    endDate: String(formData.get("endDate") ?? ""),
    participantLimit: String(formData.get("participantLimit") ?? ""),
    preferredDestinations: formData
      .getAll("preferredDestinations")
      .map((value) => String(value))
      .filter(Boolean),
    additionalRequirements: String(formData.get("additionalRequirements") ?? ""),
  };
}
