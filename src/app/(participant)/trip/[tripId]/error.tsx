"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function ParticipantError({ reset }: { reset: () => void }) {
  return (
    <ErrorState
      title="We couldn't load this trip page"
      description="The participant view failed to load. Retry, or join again with your trip code."
      reset={reset}
    />
  );
}
