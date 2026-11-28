import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PreferenceSurvey } from "@/components/participant/preference-survey";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { getParticipantPreferences } from "@/lib/auth/participant";

export const metadata: Metadata = {
  title: "Share your preferences",
  description: "Tell your PackVote organizer how you like to travel.",
};

export function generateStaticParams() {
  return [{ tripId: "preview" }];
}

export default function ParticipantPreferencesPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton bare label="Loading your survey" />}>
      <ParticipantPreferencesContent params={params} />
    </Suspense>
  );
}

async function ParticipantPreferencesContent({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;

  if (tripId === "preview") {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Participant survey"
          title="Share your preferences"
          description="A responsive, multi-step survey for budgets, dates, destinations, and travel style."
        />
        <PageSkeleton label="Preference survey preview" />
        <Button
          variant="outline"
          className="rounded-full"
          render={<Link href="/join" />}
        >
          Open a real invitation
        </Button>
      </div>
    );
  }

  const context = await getParticipantPreferences(tripId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Participant survey · ${context.trip.name}`}
        title="Share how you like to travel"
        description="Your answers are private to you and the organizer. Save as often as you like, then submit when you are ready."
      />
      <PreferenceSurvey
        tripId={tripId}
        tripName={context.trip.name}
        participantName={context.participantName}
        closedAt={context.trip.preferencesClosedAt}
        initialPreference={context.preference}
      />
    </div>
  );
}
