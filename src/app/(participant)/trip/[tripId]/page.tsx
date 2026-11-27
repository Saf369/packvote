import type { Metadata } from "next";
import { Suspense } from "react";

import { ParticipantTripView } from "@/components/participant/participant-trip-view";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { requireParticipantContext } from "@/lib/auth/participant";

export const metadata: Metadata = {
  title: "Trip participant view",
  description:
    "Your PackVote participant page for preferences and ranked-choice voting.",
};

export function generateStaticParams() {
  return [{ tripId: "preview" }];
}

export default function ParticipantTripPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton bare label="Loading your trip" />}>
      <ParticipantTripContent params={params} />
    </Suspense>
  );
}

async function ParticipantTripContent({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;
  if (tripId !== "preview") {
    await requireParticipantContext(tripId);
  }
  return <ParticipantTripView />;
}
