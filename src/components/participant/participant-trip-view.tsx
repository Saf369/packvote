"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Compass,
  Hash,
  Info,
  ListOrdered,
  Sparkles,
  Users,
} from "lucide-react";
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

const journey = [
  {
    icon: Users,
    title: "Join",
    description: "Open the organizer's link and confirm you're in.",
    state: "Ready",
  },
  {
    icon: CalendarDays,
    title: "Share preferences",
    description: "Add dates, budget, and the vibe you want.",
    state: "Next",
  },
  {
    icon: ListOrdered,
    title: "Rank and vote",
    description: "Help choose the destination the group can agree on.",
    state: "Later",
  },
] as const;

export function ParticipantTripView() {
  const tripId = useTripId();
  const participantPath = `/trip/${encodeURIComponent(tripId)}`;
  const fullParticipantLink = () =>
    `${window.location.origin}${participantPath}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="secondary" className="gap-1 text-[0.65rem]">
            <Sparkles className="size-3" aria-hidden="true" />
            Trip code {tripId}
          </Badge>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            You&apos;re in the right place.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            This is the calm, no-account participant view. Your organizer is
            still setting up the plan, so there&apos;s nothing to vote on yet.
          </p>
        </div>
        <CopyButton
          value={fullParticipantLink}
          label="Copy trip link"
          className="w-fit shrink-0"
        />
      </div>

      <Alert className="border-ocean/25 bg-ocean/5">
        <Info aria-hidden="true" />
        <AlertTitle>Phase 1 preview</AlertTitle>
        <AlertDescription>
          This route is fully navigable, but live trip data and participant
          permissions are not connected yet. The empty state below is accurate,
          not a loading failure.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 sm:grid-cols-3">
        {journey.map((step, index) => {
          const Icon = step.icon;
          const complete = index === 0;
          return (
            <Card key={step.title} className="bg-card">
              <CardContent>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex size-10 items-center justify-center rounded-xl ring-1 ${
                      complete
                        ? "bg-success/10 text-success ring-success/20"
                        : "bg-secondary text-secondary-foreground ring-border"
                    }`}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <Badge
                    variant={complete ? "secondary" : "outline"}
                    className="text-[0.6rem]"
                  >
                    {complete ? (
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

      <EmptyState
        icon={Compass}
        title="The plan isn't published yet"
        description="When your organizer adds destinations and opens a voting round, this page will show the shortlist, your ballot, and the result. For now, you can share the trip link or explore how PackVote works."
        action={
          <Button className="rounded-full" render={<Link href="/join" />}>
            Join with another code
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        }
        secondaryAction={
          <Button
            variant="outline"
            className="rounded-full"
            render={<Link href="/#how-it-works" />}
          >
            How PackVote works
          </Button>
        }
        className="bg-card"
      />

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Trip link</CardTitle>
            <Badge variant="secondary" className="text-[0.6rem]">
              Preview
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
