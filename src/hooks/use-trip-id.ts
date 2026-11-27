"use client";

import { useParams } from "next/navigation";

export function useTripId() {
  const params = useParams<{ tripId?: string | string[] }>();
  const raw = params.tripId;
  return (Array.isArray(raw) ? raw[0] : raw) ?? "preview";
}
