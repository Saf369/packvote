"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Compass,
  Hash,
  Info,
  ListOrdered,
  Lock,
  Sparkles,
  Users,
} from "lucide-react";

import { PublishedShortlist } from "@/components/participant/published-shortlist";
import { TripRoomPresence } from "@/components/participant/trip-room-presence";
import { CopyButton } from "@/components/shared/copy-button";
import { EmptyState } from "@/components/shared/empty-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useTripId } from "@/hooks/use-trip-id";
import type { RoomEvent } from "@/lib/realtime/types";
import type { ParticipantShortlist } from "@/lib/shortlist/types";

export function ParticipantTripView({
  tripName = "Your trip",
  preferenceStatus = "none",
  collectionClosed = false,
  shortlist = null,
}: {
  tripName?: string;
  preferenceStatus?: "none" | "draft" | "submitted";
  collectionClosed?: boolean;
  shortlist?: ParticipantShortlist | null;
}) {
  const tripId = useTripId();
  const router = useRouter();
  const handleRoomEvent = useCallback(
    (event: RoomEvent) => {
      if (
        event.type === "shortlist_published" ||
        event.type === "shortlist_updated"
      ) {
        router.refresh();
      }
    },
    [router],
  );
  const participantPath = `/trip/${encodeURIComponent(tripId)}`;
  const surveyPath = `/trip/${encodeURIComponent(tripId)}/preferences`;
  const fullParticipantLink = () =>
    `${window.location.origin}${participantPath}`;

  const preferenceState = collectionClosed
    ? "Closed"
    : preferenceStatus === "submitted"
      ? "Done"
      : preferenceStatus === "draft"
        ? "In progress"
        : "Ready";

  const journey = [
    {
      icon: Users,
      title: "Join",
      description: "You are in. This link is your private entry point.",
      state: "Done",
      complete: true,
    },
    {
      icon: CalendarDays,
      title: "Share preferences",
      description: "Add your budget, dates, destinations, and travel style.",
      state: preferenceState,
      complete: preferenceStatus === "submitted",
    },
    {
      icon: ListOrdered,
      title: shortlist ? "Review shortlist" : "Rank and vote",
      description: shortlist
        ? "The organizer published the final destinations below."
        : "Help choose the destination the group can agree on.",
      state: shortlist ? "Live" : "Later",
      complete: Boolean(shortlist),
    },
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="secondary" className="gap-1 text-[0.65rem]">
            <Sparkles className="size-3" aria-hidden="true" />
            {tripName}
          </Badge>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            You&apos;re in the right place.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            This is your calm, no-account participant space. Share your travel
            preferences first; ranking and voting open after the organizer
            publishes the shortlist.
          </p>
        </div>
        <CopyButton
          value={fullParticipantLink}
          label="Copy trip link"
          className="w-fit shrink-0"
        />
      </div>

      <Alert
        className={
          collectionClosed
            ? "border-destructive/25 bg-destructive/5"
            : "border-ocean/25 bg-ocean/5"
        }
      >
        {collectionClosed ? (
          <Lock aria-hidden="true" />
        ) : (
          <Info aria-hidden="true" />
        )}
        <AlertTitle>
          {collectionClosed
            ? "Preference collection is closed"
            : preferenceStatus === "submitted"
              ? "Preferences submitted"
              : "Your preferences are waiting"}
        </AlertTitle>
        <AlertDescription>
          {collectionClosed
            ? "The organizer has locked submissions. Contact them if you need to change an answer."
            : preferenceStatus === "submitted"
              ? "You can still edit your answers while collection is open."
              : "The survey takes a few minutes. You can save a draft and return at any time."}
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 sm:grid-cols-3">
        {journey.map((step) => {
          const Icon = step.icon;
          return (
            <Card key={step.title} className="bg-card">
              <CardContent>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex size-10 items-center justify-center rounded-xl ring-1 ${
                      step.complete
                        ? "bg-success/10 text-success ring-success/20"
                        : "bg-secondary text-secondary-foreground ring-border"
                    }`}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <Badge
                    variant={step.complete ? "secondary" : "outline"}
                    className="text-[0.6rem]"
                  >
                    {step.complete ? (
                      <Check className="size-2.5" aria-hidden="true" />
                    ) : null}
                    {step.state}
                  </Badge>
                </div>
                <p className="mt-4 text-sm font-semibold">{step.title}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {step.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {tripId !== "preview" ? (
        <TripRoomPresence tripId={tripId} onEvent={handleRoomEvent} />
      ) : null}

      {shortlist ? (
        <PublishedShortlist shortlist={shortlist} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Destinations are still private</CardTitle>
            <CardDescription>
              The organizer has not published the shortlist yet. You will see
              it here as soon as it goes live.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <EmptyState
        icon={Compass}
        title={preferenceStatus === "submitted" ? "Nice work" : "Ready when you are"}
        description="Your answers help the organizer build a shortlist that fits the whole group. Nothing is shared beyond your own answers and the organizer."
        action={
          <Button className="rounded-full" render={<Link href={surveyPath} />}>
            {preferenceStatus === "submitted" ? "View preferences" : "Share preferences"}
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        }
        secondaryAction={
          <Button
            variant="outline"
            className="rounded-full"
            render={<Link href="/join" />}
          >
            Join with another code
          </Button>
        }
        className="bg-card"
      />

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Trip link</CardTitle>
            <Badge variant="secondary" className="text-[0.6rem]">
              Live
            </Badge>
          </div>
          <CardDescription>
            Share this with anyone who needs to find the trip.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-muted/50 px-3 py-2.5">
              <Hash className="size-4 shrink-0 text-ocean" aria-hidden="true" />
              <code className="truncate font-mono text-xs">{participantPath}</code>
            </div>
            <CopyButton
              value={fullParticipantLink}
              label="Copy full link"
              copiedLabel="Copied"
              size="default"
              className="shrink-0"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
