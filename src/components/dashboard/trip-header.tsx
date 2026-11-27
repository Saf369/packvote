"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";

import { InviteDialog } from "@/components/dashboard/invite-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { tripStatusLabel } from "@/lib/trips/status";

export function TripHeader({
  tripId,
  tripName,
  status,
  isPreview = false,
}: {
  tripId: string;
  tripName?: string;
  status?: string;
  isPreview?: boolean;
}) {
  const participantPath = `/trip/${encodeURIComponent(tripId)}`;

  return (
    <PageHeader
      eyebrow={
        status ? `Trip management · ${tripStatusLabel(status)}` : "Trip management"
      }
      title={tripName ?? "Trip workspace"}
      description={
        isPreview
          ? "Previewing the management layout for the sample trip code. Trip details, travelers, and dates populate from Supabase on real trip pages."
          : "Live trip configuration from Supabase. Only the organizer can edit these details; travelers join with their own invitation token."
      }
      actions={
        isPreview ? (
          <>
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              render={<Link href={participantPath} />}
            >
              Participant preview
            </Button>
            <InviteDialog tripId={tripId} />
          </>
        ) : (
          <Button
            size="sm"
            className="rounded-full"
            render={<Link href={`/trips/${encodeURIComponent(tripId)}/edit`} />}
          >
            <Pencil data-icon="inline-start" aria-hidden="true" />
            Edit trip
          </Button>
        )
      }
    />
  );
}
