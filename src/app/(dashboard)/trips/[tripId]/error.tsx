"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function TripError({ reset }: { reset: () => void }) {
  return (
    <ErrorState
      title="We couldn't open this trip"
      description="The trip workspace failed to load. Retry the page, or return to your dashboard."
      reset={reset}
    />
  );
}
