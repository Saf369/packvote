import "server-only";

import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const PARTICIPANT_COOKIE = "packvote_participant";

/** Reads the opaque invite token from an HttpOnly cookie. */
export async function getParticipantToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(PARTICIPANT_COOKIE)?.value ?? null;
}

/** Creates a Supabase client that carries the invite token as a request header. */
export async function createParticipantClient(token: string) {
  return createClient({ headers: { "x-participant-token": token } });
}

export async function requireParticipantContext(tripId: string) {
  if (!hasSupabaseEnv() || !isValidUuid(tripId)) notFound();

  const token = await getParticipantToken();
  if (!token) notFound();

  const supabase = await createParticipantClient(token);
  const { data, error } = await supabase.rpc("current_participant_id");
  if (error || !data) notFound();

  const participantId = String(data);
  const { data: trip, error: tripError } = await supabase
    .from("trips")
    .select("id, name, description, status")
    .eq("id", tripId)
    .maybeSingle();

  if (tripError || !trip) notFound();

  return { token, participantId, trip };
}

export async function getParticipantDestinations(token: string, tripId: string) {
  const supabase = await createParticipantClient(token);
  const { data, error } = await supabase
    .from("destinations")
    .select("id, name, description, estimated_budget, status")
    .eq("trip_id", tripId)
    .order("compatibility_score", { ascending: false })
    .limit(20);

  return error ? [] : data;
}

function isValidUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}
