import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";

import { AuthSetupNotice } from "@/components/auth/auth-shell";
import { TripForm } from "@/components/dashboard/trip-form";
import { TripStatusBadge } from "@/components/dashboard/trip-status-badge";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { Button } from "@/components/ui/button";
import { getEditableTrip } from "@/lib/auth/dal";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Edit trip",
  description: "Update a real PackVote trip configuration.",
};

export default async function EditTripPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton bare label="Loading trip settings" />}>
      <EditTripContent params={params} />
    </Suspense>
  );
}

async function EditTripContent({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;

  if (!hasSupabaseEnv()) {
    return (
      <div className="space-y-6">
        <AuthSetupNotice />
        <p className="text-sm text-muted-foreground">
          Configure Supabase to edit real trips.
        </p>
      </div>
    );
  }

  if (tripId === "preview") {
    return (
      <div className="space-y-4">
        <PageHeader
          eyebrow="Preview"
          title="Trip settings preview"
          description="This sample trip is not stored in Supabase, so there are no settings to edit. Create a real trip to use this form."
        />
        <Button
          variant="outline"
          className="rounded-full"
          render={<Link href="/trips/new" />}
        >
          Create a real trip
        </Button>
      </div>
    );
  }

  const trip = await getEditableTrip(tripId);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Trip management"
        title={`Edit ${trip.name}`}
        description="Update the trip details, budget, dates, and destination preferences. Lifecycle changes are managed on the trip overview."
        actions={
          <Button
            variant="ghost"
            size="sm"
            className="rounded-full"
            render={<Link href={`/trips/${trip.id}`} />}
          >
            <ArrowLeft data-icon="inline-start" aria-hidden="true" />
            Back to trip
          </Button>
        }
      />
      <TripStatusBadge status={trip.status} archived={Boolean(trip.archivedAt)} />
      <TripForm
        mode="edit"
        tripId={trip.id}
        defaults={{
          name: trip.name,
          description: trip.description,
          startingLocation: trip.startingLocation,
          budgetMin: String(trip.budgetMin),
          budgetMax: String(trip.budgetMax),
          startDate: trip.startDate ?? "",
          endDate: trip.endDate ?? "",
          participantLimit: String(trip.participantLimit),
          preferredDestinations: trip.preferredDestinations,
          additionalRequirements: trip.additionalRequirements,
        }}
      />
    </div>
  );
}
