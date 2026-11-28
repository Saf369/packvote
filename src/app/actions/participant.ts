"use server";

import { and, eq, gt, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { sha256Hex } from "@/lib/auth/crypto";
import { PARTICIPANT_COOKIE } from "@/lib/auth/participant";
import {
  inviteTokenSchema,
  toFieldErrors,
  type AuthState,
} from "@/lib/auth/validation";
import { getDb } from "@/lib/db";
import { invitations, participants } from "@/lib/db/schema";
import { notifyParticipantJoined } from "@/lib/realtime/trip-room";

async function setParticipantSession(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(PARTICIPANT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

/**
 * Exchanges a raw invitation token for a server-verified trip id and stores the
 * token only in an HttpOnly cookie. D1 stores only its SHA-256 hash.
 */
export async function joinTripAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = inviteTokenSchema.safeParse({ token: formData.get("token") });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter the full invitation token.",
      errors: toFieldErrors(parsed.error),
    };
  }

  const token = parsed.data.token;
  const tokenHash = await sha256Hex(token);
  const db = await getDb();
  const now = new Date().toISOString();

  const invitationRows = await db
    .select({ id: invitations.id, tripId: invitations.tripId })
    .from(invitations)
    .where(
      and(
        eq(invitations.tokenHash, tokenHash),
        isNull(invitations.revokedAt),
        gt(invitations.expiresAt, now),
      ),
    )
    .limit(1);
  const invitation = invitationRows[0];

  if (!invitation) {
    return {
      status: "error",
      message: "That invitation is invalid, expired, or already used.",
    };
  }

  const participantRows = await db
    .select({
      id: participants.id,
      name: participants.name,
      status: participants.status,
    })
    .from(participants)
    .where(
      and(
        eq(participants.accessTokenHash, tokenHash),
        eq(participants.tripId, invitation.tripId),
      ),
    )
    .limit(1);
  const participant = participantRows[0];

  if (!participant || participant.status === "declined") {
    return {
      status: "error",
      message: "That invitation is invalid, expired, or already used.",
    };
  }

  const firstJoin = participant.status === "invited";
  if (firstJoin) {
    // D1 is the source of truth. Realtime is a best-effort notice afterwards.
    await db
      .update(participants)
      .set({ status: "joined", joinedAt: now })
      .where(eq(participants.id, participant.id));
    try {
      await notifyParticipantJoined(
        invitation.tripId,
        participant.id,
        participant.name,
      );
    } catch {
      // A Durable Object outage must not undo the committed join.
    }
  }

  await setParticipantSession(token);
  revalidatePath(`/trips/${invitation.tripId}`);
  revalidatePath(`/trip/${invitation.tripId}`);
  redirect(`/trip/${encodeURIComponent(invitation.tripId)}`);
}
