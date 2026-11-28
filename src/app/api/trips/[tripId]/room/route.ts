import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";

import { PARTICIPANT_COOKIE } from "@/lib/auth/participant";
import { sha256Hex } from "@/lib/auth/crypto";
import { getSessionUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { participants, trips } from "@/lib/db/schema";

type Identity = {
  userId: string;
  participantId: string | null;
  displayName: string;
  role: "organizer" | "participant";
};

async function authorize(tripId: string): Promise<Identity | null> {
  const db = await getDb();

  const user = await getSessionUser();
  if (user) {
    const owned = await db
      .select({ id: trips.id })
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.organizerId, user.id)))
      .limit(1);
    if (owned.length > 0) {
      return {
        userId: user.id,
        participantId: null,
        displayName: user.fullName,
        role: "organizer",
      };
    }
  }

  const token = (await cookies()).get(PARTICIPANT_COOKIE)?.value;
  if (!token) return null;

  const tokenHash = await sha256Hex(token);
  const joined = await db
    .select({
      participantId: participants.id,
      participantName: participants.name,
      userId: participants.id,
    })
    .from(participants)
    .where(
      and(
        eq(participants.accessTokenHash, tokenHash),
        eq(participants.tripId, tripId),
        eq(participants.status, "joined"),
      ),
    )
    .limit(1);

  const participant = joined[0];
  if (!participant) return null;

  return {
    userId: participant.participantId,
    participantId: participant.participantId,
    displayName: participant.participantName,
    role: "participant",
  };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ tripId: string }> },
) {
  const { tripId } = await params;
  const identity = await authorize(tripId);

  if (!identity) {
    return new Response("Not authorized for this trip room", { status: 403 });
  }

  const roomUrl = new URL(`/trip/${encodeURIComponent(tripId)}`, request.url);
  const headers = new Headers(request.headers);
  headers.delete("x-packvote-trip-id");
  headers.delete("x-packvote-user-id");
  headers.delete("x-packvote-participant-id");
  headers.delete("x-packvote-display-name");
  headers.delete("x-packvote-role");
  headers.set("x-packvote-trip-id", tripId);
  headers.set("x-packvote-user-id", identity.userId);
  headers.set("x-packvote-display-name", identity.displayName);
  headers.set("x-packvote-role", identity.role);
  if (identity.participantId) {
    headers.set("x-packvote-participant-id", identity.participantId);
  }

  const { env } = await getCloudflareContext({ async: true });
  return env.TRIP_ROOM.getByName(tripId).fetch(
    new Request(roomUrl, { method: request.method, headers }),
  );
}
