"use server";

import { and, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { randomToken, sha256Hex } from "@/lib/auth/crypto";
import { requireOrganizerTrip } from "@/lib/auth/dal";
import { getDb } from "@/lib/db";
import { invitations, participants } from "@/lib/db/schema";
import {
  createInvitationSchema,
  invitationActionSchema,
  participantActionSchema,
  toInvitationFieldErrors,
  type InvitationState,
} from "@/lib/invitations/validation";
import {
  notifyParticipantLeft,
} from "@/lib/realtime/trip-room";

function errorState(
  message: string,
  options?: Pick<InvitationState, "errors">,
): InvitationState {
  return { status: "error", message, ...options };
}

function successState(message: string, invitePath?: string): InvitationState {
  return { status: "success", message, invitePath };
}

function friendlyInvitationError(message: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes("participants.access_token_hash")) {
    return "That invitation token is already in use. Try again.";
  }
  if (normalized.includes("participants.trip_id, participants.email")) {
    return "That email already has an invitation for this trip.";
  }
  if (normalized.includes("invitations.token_hash")) {
    return "That invitation token is already in use. Try again.";
  }
  if (normalized.includes("check constraint failed")) {
    return "One or more invitation values are not valid. Review the form and try again.";
  }
  return "Something went wrong. Please try again.";
}

function revalidateInvitations(tripId: string) {
  revalidatePath("/dashboard");
  revalidatePath(`/trips/${tripId}`);
}

/** Realtime is best-effort: D1 has already been committed at this point. */
async function broadcastLeave(tripId: string, participantId: string) {
  try {
    await notifyParticipantLeft(tripId, participantId);
  } catch {
    // Presence broadcasts must never undo a committed invitation change.
  }
}

/**
 * Creates one single-use invitation and its participant record. The raw token
 * is returned once; D1 stores only its SHA-256 hash.
 */
export async function createInvitationAction(
  _previous: InvitationState,
  formData: FormData,
): Promise<InvitationState> {
  const parsed = createInvitationSchema.safeParse({
    tripId: formData.get("tripId"),
    name: formData.get("name"),
    email: formData.get("email") ?? "",
    expiresInDays: formData.get("expiresInDays"),
  });
  if (!parsed.success) {
    return errorState("Check the highlighted fields.", {
      errors: toInvitationFieldErrors(parsed.error),
    });
  }

  const trip = await requireOrganizerTrip(parsed.data.tripId);
  const email = parsed.data.email ? parsed.data.email.trim().toLowerCase() : null;
  const db = await getDb();

  const activeParticipants = await db
    .select({ id: participants.id })
    .from(participants)
    .where(
      and(
        eq(participants.tripId, trip.id),
        ne(participants.status, "declined"),
      ),
    );
  if (activeParticipants.length >= trip.participantLimit) {
    return errorState(
      "This trip has reached its participant limit. Increase the limit before inviting more travelers.",
    );
  }

  if (email) {
    const duplicate = await db
      .select({ id: participants.id })
      .from(participants)
      .where(
        and(eq(participants.tripId, trip.id), eq(participants.email, email)),
      )
      .limit(1);
    if (duplicate.length > 0) {
      return errorState("That email already has an invitation for this trip.");
    }
  }

  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(
    Date.now() + parsed.data.expiresInDays * 86_400_000,
  ).toISOString();

  let createdInvitationId = "";
  try {
    const insertedInvitation = await db
      .insert(invitations)
      .values({
        id: crypto.randomUUID(),
        tripId: trip.id,
        tokenHash,
        expiresAt,
      })
      .returning({ id: invitations.id });
    createdInvitationId = insertedInvitation[0]?.id ?? "";
    if (!createdInvitationId) {
      return errorState("Could not create the invitation. Please try again.");
    }

    await db.insert(participants).values({
      id: crypto.randomUUID(),
      tripId: trip.id,
      name: parsed.data.name,
      email,
      accessTokenHash: tokenHash,
      status: "invited",
    });
  } catch (error) {
    if (createdInvitationId) {
      try {
        await db.delete(invitations).where(eq(invitations.id, createdInvitationId));
      } catch {
        // Leave no usable invitation behind; the cleanup itself is non-fatal.
      }
    }
    return errorState(
      friendlyInvitationError(error instanceof Error ? error.message : "Unknown error"),
    );
  }

  revalidateInvitations(trip.id);
  return successState(
    "Invitation created. Copy or share this link now — the token is not shown again.",
    `/join?token=${encodeURIComponent(token)}`,
  );
}

/** Revokes the link and disables the linked participant's active session. */
export async function revokeInvitationAction(
  _previous: InvitationState,
  formData: FormData,
): Promise<InvitationState> {
  const parsed = invitationActionSchema.safeParse({
    tripId: formData.get("tripId"),
    invitationId: formData.get("invitationId"),
  });
  if (!parsed.success) return errorState("Invalid invitation.");

  const trip = await requireOrganizerTrip(parsed.data.tripId);
  const db = await getDb();
  const invitationRows = await db
    .select({ id: invitations.id, tokenHash: invitations.tokenHash })
    .from(invitations)
    .where(
      and(
        eq(invitations.id, parsed.data.invitationId),
        eq(invitations.tripId, trip.id),
        isNull(invitations.revokedAt),
      ),
    )
    .limit(1);
  const invitation = invitationRows[0];
  if (!invitation) {
    return errorState("Invitation not found or already revoked.");
  }

  const linkedRows = await db
    .select({ id: participants.id, status: participants.status })
    .from(participants)
    .where(
      and(
        eq(participants.tripId, trip.id),
        eq(participants.accessTokenHash, invitation.tokenHash),
      ),
    )
    .limit(1);
  const linked = linkedRows[0];
  const now = new Date().toISOString();

  await db
    .update(invitations)
    .set({ revokedAt: now })
    .where(eq(invitations.id, invitation.id));
  if (linked) {
    await db
      .update(participants)
      .set({ status: "declined", joinedAt: null })
      .where(eq(participants.id, linked.id));
  }

  revalidateInvitations(trip.id);
  if (linked?.status === "joined") {
    await broadcastLeave(trip.id, linked.id);
  }
  return successState("Invitation revoked. Access is disabled.");
}

/** Deletes the participant row and invalidates its linked invitation. */
export async function removeParticipantAction(
  _previous: InvitationState,
  formData: FormData,
): Promise<InvitationState> {
  const parsed = participantActionSchema.safeParse({
    tripId: formData.get("tripId"),
    participantId: formData.get("participantId"),
  });
  if (!parsed.success) return errorState("Invalid participant.");

  const trip = await requireOrganizerTrip(parsed.data.tripId);
  const db = await getDb();
  const rows = await db
    .select({
      id: participants.id,
      status: participants.status,
      accessTokenHash: participants.accessTokenHash,
    })
    .from(participants)
    .where(
      and(
        eq(participants.id, parsed.data.participantId),
        eq(participants.tripId, trip.id),
      ),
    )
    .limit(1);
  const participant = rows[0];
  if (!participant) return errorState("Participant not found.");

  const now = new Date().toISOString();
  await db
    .update(invitations)
    .set({ revokedAt: now })
    .where(
      and(
        eq(invitations.tripId, trip.id),
        eq(invitations.tokenHash, participant.accessTokenHash),
        isNull(invitations.revokedAt),
      ),
    );

  const deleted = await db
    .delete(participants)
    .where(
      and(
        eq(participants.id, participant.id),
        eq(participants.tripId, trip.id),
      ),
    )
    .returning({ id: participants.id });
  if (!deleted.length) return errorState("Participant not found.");

  revalidateInvitations(trip.id);
  if (participant.status === "joined") {
    await broadcastLeave(trip.id, participant.id);
  }
  return successState("Participant removed from this trip.");
}
