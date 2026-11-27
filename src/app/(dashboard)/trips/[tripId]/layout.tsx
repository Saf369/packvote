import { Suspense } from "react";

import { TripHeader } from "@/components/dashboard/trip-header";
import { TripTabs } from "@/components/dashboard/trip-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { requireOrganizerTrip } from "@/lib/auth/dal";

export function generateStaticParams() {
  return [{ tripId: "preview" }];
}

function TripHeaderFallback() {
  return (
    <div className="space-y-3 border-b border-border pb-6">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-8 w-64 max-w-full" />
      <Skeleton className="h-4 w-full max-w-xl" />
    </div>
  );
}

function TripTabsFallback() {
  return (
    <div className="flex gap-4 border-b border-border pb-3">
      <Skeleton className="h-7 w-24" />
      <Skeleton className="h-7 w-28" />
      <Skeleton className="h-7 w-20" />
    </div>
  );
}

async function TripHeaderLoader({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;
  if (tripId === "preview") {
    return <TripHeader tripId={tripId} isPreview />;
  }

  const trip = await requireOrganizerTrip(tripId);
  return (
    <TripHeader
      tripId={trip.id}
      tripName={trip.name}
      status={trip.status}
    />
  );
}

export default function TripLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tripId: string }>;
}) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<TripHeaderFallback />}>
        <TripHeaderLoader params={params} />
      </Suspense>
      <Suspense fallback={<TripTabsFallback />}>
        <TripTabs />
      </Suspense>
      <div>{children}</div>
    </div>
  );
}
