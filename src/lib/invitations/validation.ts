import { z } from "zod";

export const INVITATION_EXPIRY_OPTIONS = [1, 7, 30] as const;

export const createInvitationSchema = z.object({
  tripId: z.string().uuid("Invalid trip."),
  name: z
    .string()
    .trim()
    .min(2, "Use at least 2 characters.")
    .max(120, "Use 120 characters or fewer."),
  email: z
    .union([z.literal(""), z.string().trim().email("Enter a valid email address.")])
    .optional(),
  expiresInDays: z.coerce
    .number()
    .int("Choose a valid expiry.")
    .min(1, "Invitations must last at least one day.")
    .max(30, "Invitations can last at most 30 days."),
});

export const invitationActionSchema = z.object({
  tripId: z.string().uuid("Invalid trip."),
  invitationId: z.string().uuid("Invalid invitation."),
});

export const participantActionSchema = z.object({
  tripId: z.string().uuid("Invalid trip."),
  participantId: z.string().uuid("Invalid participant."),
});

export type InvitationFieldErrors = {
  tripId?: string[];
  name?: string[];
  email?: string[];
  expiresInDays?: string[];
};

export type InvitationState = {
  status: "idle" | "success" | "error";
  message: string;
  errors?: InvitationFieldErrors;
  invitePath?: string;
};

export const initialInvitationState: InvitationState = {
  status: "idle",
  message: "",
};

export function toInvitationFieldErrors(error: z.ZodError): InvitationFieldErrors {
  return z.flattenError(error).fieldErrors as InvitationFieldErrors;
}
