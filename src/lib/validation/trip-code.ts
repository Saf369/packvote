import { z } from "zod";

export const tripCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(4, "Trip codes are at least 4 characters.")
    .max(64, "Trip codes are 64 characters or fewer.")
    .regex(
      /^[a-zA-Z0-9-]+$/,
      "Use letters, numbers, and hyphens only.",
    ),
});

export type TripCodeValues = z.infer<typeof tripCodeSchema>;
