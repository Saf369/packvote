import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Map,
  Plus,
  Users,
} from "lucide-react";

import { TripStatusBadge } from "@/components/dashboard/trip-status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getDashboardData, type TripSummary } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Workspace",
  description: "Your authenticated PackVote planning workspace.",
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton bare label="Loading your workspace" />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const data = await getDashboardData();

  const stats = [
    {
      label: "Total trips",
      value: data.totalTrips,
      icon: Map,
      hint: "All trips you organize",
    },
    {
      label: "Active trips",
      value: data.activeTrips,
      icon: CalendarClock,
      hint: "Not archived or finished",
    },
    {
      label: "Total participants",
      value: data.totalParticipants,
      icon: Users,
      hint: "Joined on non-archived trips",
    },
    {
      label: "Pending survey responses",
      value: data.pendingSurveys,
      icon: ClipboardList,
      hint: "Joined, not responded",
    },
    {
      label: "Completed surveys",
      value: data.completedSurveys,
      icon: CheckCircle2,
      hint: "Preferences received",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organizer workspace"
        title="Your trips at a glance"
        description="Live counts from Supabase across every trip you organize. Survey totals include travelers who joined but have not submitted preferences yet."
        actions={
          <Button
            className="rounded-full"
            render={<Link href="/trips/new" />}
          >
            <Plus data-icon="inline-start" aria-hidden="true" />
            New trip
          </Button>
        }
      />

      <section
        aria-label="Trip statistics"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="h-full">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardDescription className="text-xs">
                    {stat.label}
                  </CardDescription>
                  <span className="flex size-8 items-center justify-center rounded-xl bg-ocean/10 text-ocean ring-1 ring-ocean/20">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                </div>
                <CardTitle className="text-3xl font-bold tracking-tight">
                  {stat.value}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <p className="text-xs text-muted-foreground">{stat.hint}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Recent trips</CardTitle>
              <CardDescription>
                The six most recently updated trips in your workspace.
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full"
              render={<Link href="/trips/new" />}
            >
              Create another
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {data.recentTrips.length === 0 ? (
            <EmptyState
              icon={Map}
              title="No trips yet"
              description="Create your first trip to start collecting preferences and recommendations from your group."
              action={
                <Button
                  className="rounded-full"
                  render={<Link href="/trips/new" />}
                >
                  Create a trip
                </Button>
              }
              secondaryAction={
                <Button
                  variant="outline"
                  className="rounded-full"
                  render={<Link href="/trips/preview" />}
                >
                  Explore the preview
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-border">
              {data.recentTrips.map((trip) => (
                <li key={trip.id}>
                  <TripRow trip={trip} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TripRow({ trip }: { trip: TripSummary }) {
  const totalSurveys = trip.completedSurveys + trip.pendingSurveys;
  const percent =
    totalSurveys === 0
      ? 0
      : Math.round((trip.completedSurveys / totalSurveys) * 100);
  const updated = new Date(trip.updatedAt);
  const updatedLabel = Number.isNaN(updated.getTime())
    ? "Recently"
    : new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(updated);

  return (
    <Link
      href={`/trips/${trip.id}`}
      className="flex flex-col gap-3 rounded-xl px-2 py-4 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold">{trip.name}</p>
          <TripStatusBadge status={trip.status} archived={Boolean(trip.archivedAt)} />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Users className="size-3.5" aria-hidden="true" />
            {trip.joinedParticipants} joined
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ClipboardList className="size-3.5" aria-hidden="true" />
            {trip.completedSurveys}/{totalSurveys} surveys
          </span>
          <span>{updatedLabel}</span>
        </div>
      </div>
      <div className="w-full shrink-0 sm:w-40">
        <div className="mb-1 flex items-center justify-between text-[0.65rem] text-muted-foreground">
          <span>Survey progress</span>
          <span>{percent}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-ocean"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
      <Badge variant="ghost" className="hidden text-ocean sm:inline-flex">
        Open
        <ArrowRight data-icon="inline-end" aria-hidden="true" />
      </Badge>
    </Link>
  );
}
