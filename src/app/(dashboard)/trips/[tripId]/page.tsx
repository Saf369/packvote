import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleDollarSign,
  ClipboardList,
  Mail,
  Map,
  MapPin,
  Sparkles,
  Users,
  Vote,
} from "lucide-react";

import { InvitationManager } from "@/components/dashboard/invitation-manager";
import { ParticipantList } from "@/components/dashboard/participant-list";
import { TripCodeCard } from "@/components/dashboard/trip-code-card";
import { TripManagementControls } from "@/components/dashboard/trip-management-controls";
import { TripStatusBadge } from "@/components/dashboard/trip-status-badge";
import { EmptyState } from "@/components/shared/empty-state";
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
import {
  getTripDetails,
  getTripParticipants,
  type ParticipantRecord,
  type TripDetails,
} from "@/lib/auth/dal";

export function generateStaticParams() {
  return [{ tripId: "preview" }];
}

const setupSteps = [
  "Add destination options and a budget range",
  "Invite travelers with the participant link",
  "Open a preference round",
  "Launch the ranked-choice vote",
] as const;

export default function TripOverviewPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton bare label="Loading trip" />}>
      <TripOverviewContent params={params} />
    </Suspense>
  );
}

async function TripOverviewContent({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;

  if (tripId === "preview") return <TripPreview />;

  const [trip, participants] = await Promise.all([
    getTripDetails(tripId),
    getTripParticipants(tripId),
  ]);
  return (
    <TripDetailsView trip={trip} participants={participants} />
  );
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string | null) {
  if (!value) return "Not set";
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "Not set";
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function tripDuration(trip: TripDetails) {
  if (!trip.startDate || !trip.endDate) return null;
  const start = new Date(`${trip.startDate}T00:00:00.000Z`).getTime();
  const end = new Date(`${trip.endDate}T00:00:00.000Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.round((end - start) / 86_400_000) + 1;
}

function ProgressBar({ percent }: { percent: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full bg-ocean transition-all"
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  );
}

function DetailItem({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  icon?: typeof MapPin;
}) {
  return (
    <div className="flex gap-3 rounded-xl border border-border bg-background p-3">
      {Icon ? (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground ring-1 ring-border">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      ) : null}
      <div>
        <p className="text-[0.65rem] font-semibold tracking-wide text-muted-foreground uppercase">
          {label}
        </p>
        <div className="mt-0.5 text-sm font-medium">{value}</div>
      </div>
    </div>
  );
}

function TripDetailsView({
  trip,
  participants,
}: {
  trip: TripDetails;
  participants: ParticipantRecord[];
}) {
  const totalSurveys = trip.completedSurveys + trip.pendingSurveys;
  const surveyPercent =
    totalSurveys === 0
      ? 0
      : Math.round((trip.completedSurveys / totalSurveys) * 100);
  const duration = tripDuration(trip);
  const initials = trip.organizer.fullName
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5">
        <Card>
          <CardHeader className="border-b border-border">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Trip overview</CardTitle>
                <CardDescription>
                  The configuration you set when creating this trip.
                </CardDescription>
              </div>
              <TripStatusBadge
                status={trip.status}
                archived={Boolean(trip.archivedAt)}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <p className="text-sm leading-6 text-muted-foreground">
              {trip.description || "No description has been added yet."}
            </p>
            <div>
              <p className="text-xs font-semibold text-muted-foreground">
                Preferred destination categories
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {trip.preferredDestinations.length > 0 ? (
                  trip.preferredDestinations.map((category) => (
                    <Badge key={category} variant="secondary">
                      {category}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">
                    None selected
                  </span>
                )}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground">
                Additional requirements
              </p>
              <p className="mt-1 text-sm leading-6 text-foreground">
                {trip.additionalRequirements || "No additional requirements."}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invitations</CardTitle>
            <CardDescription>
              Issue one secure link per traveler with a built-in expiry.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <InvitationManager tripId={trip.id} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Participant list</CardTitle>
            <CardDescription>
              Joining status and invitation state for everyone on this trip.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ParticipantList
              tripId={trip.id}
              participants={participants}
              participantLimit={trip.participantLimit}
            />
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Budget</CardTitle>
              <CardDescription>Per-person range for the group.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <DetailItem
                icon={CircleDollarSign}
                label="Minimum"
                value={formatNumber(trip.budgetMin)}
              />
              <DetailItem
                icon={CircleDollarSign}
                label="Maximum"
                value={formatNumber(trip.budgetMax)}
              />
              <DetailItem
                icon={MapPin}
                label="Starting from"
                value={trip.startingLocation || "Not set"}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Dates</CardTitle>
              <CardDescription>Travel window for this trip.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <DetailItem
                icon={CalendarDays}
                label="Starts"
                value={formatDate(trip.startDate)}
              />
              <DetailItem
                icon={CalendarDays}
                label="Ends"
                value={formatDate(trip.endDate)}
              />
              <DetailItem
                icon={CalendarDays}
                label="Duration"
                value={duration ? `${duration} day${duration === 1 ? "" : "s"}` : "Not set"}
              />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Participants and surveys</CardTitle>
            <CardDescription>
              Progress rolls up from real participant and preference rows.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <DetailItem
                icon={Users}
                label="Joined"
                value={`${trip.joinedParticipants} of ${trip.participantLimit}`}
              />
              <DetailItem
                icon={Users}
                label="Invited"
                value={trip.invitedParticipants}
              />
              <DetailItem
                icon={ClipboardList}
                label="Responses"
                value={`${trip.completedSurveys}/${totalSurveys}`}
              />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>Survey completion</span>
                <span>{surveyPercent}%</span>
              </div>
              <ProgressBar percent={surveyPercent} />
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span>{trip.completedSurveys} completed</span>
                <span>{trip.pendingSurveys} pending</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <aside className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Organizer</CardTitle>
            <CardDescription>This trip&apos;s verified account owner.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ocean/10 text-xs font-bold text-ocean ring-1 ring-ocean/20">
                {initials || "PV"}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {trip.organizer.fullName}
                </p>
                <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                  <Mail className="size-3" aria-hidden="true" />
                  {trip.organizer.email}
                </p>
              </div>
            </div>
            <p className="mt-4 rounded-lg bg-muted/60 p-3 text-xs leading-5 text-muted-foreground">
              Participant access uses private invitation tokens, not this
              organizer account.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Decision progress</CardTitle>
            <CardDescription>What the group has reached so far.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <DetailItem
              icon={Sparkles}
              label="Recommendations"
              value={trip.recommendationStatus}
            />
            <p className="px-3 text-xs leading-5 text-muted-foreground">
              {trip.recommendationDetail}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="w-full rounded-full"
              render={<Link href={`/trips/${trip.id}/recommendations`} />}
            >
              Review recommendations
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Button>
            <DetailItem icon={Vote} label="Voting" value={trip.votingStatus} />
            <p className="px-3 text-xs leading-5 text-muted-foreground">
              {trip.votingDetail}
            </p>
            <DetailItem
              icon={Map}
              label="Destinations"
              value={
                trip.destinationCount > 0
                  ? `${trip.destinationCount} stored`
                  : "None stored"
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Manage trip</CardTitle>
            <CardDescription>
              Organizer-only configuration and lifecycle controls.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TripManagementControls
              tripId={trip.id}
              status={trip.status}
              archived={Boolean(trip.archivedAt)}
            />
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}

function TripPreview() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <EmptyState
          icon={Map}
          title="No trip details stored yet"
          description="This is the trip-management shell, wired for nested navigation, invites, and participant links. Live trip details appear here when you open a real trip."
          action={
            <Button
              className="rounded-full"
              render={<Link href="/trip/preview" />}
            >
              Preview participant page
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Button>
          }
          secondaryAction={
            <Button
              variant="outline"
              className="rounded-full"
              render={<Link href="/trips/new" />}
            >
              Create a real trip
            </Button>
          }
          className="min-h-[340px] bg-card"
        />

        <Card>
          <CardHeader>
            <CardTitle>Trip setup</CardTitle>
            <CardDescription>
              The four steps this workspace is designed to guide.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3">
              {setupSteps.map((step, index) => (
                <li
                  key={step}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-3"
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                    {index + 1}
                  </span>
                  <p className="text-sm text-muted-foreground">{step}</p>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <Suspense
          fallback={<div className="h-52 rounded-xl bg-card ring-1 ring-foreground/10" />}
        >
          <TripCodeCard />
        </Suspense>

        <Card>
          <CardHeader>
            <CardTitle>Trip snapshot</CardTitle>
            <CardDescription>What the live view will surface.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {[
                { icon: CalendarDays, label: "Dates and duration" },
                { icon: Users, label: "Traveler responses" },
                { icon: Check, label: "Decision progress" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.label}
                    className="flex items-center gap-2 text-xs text-muted-foreground"
                  >
                    <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-secondary-foreground ring-1 ring-border">
                      <Icon className="size-3.5" aria-hidden="true" />
                    </span>
                    {item.label}
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 rounded-lg bg-muted/60 p-3">
              <p className="text-xs leading-5 text-muted-foreground">
                The preview code is intentional. No fake trip is stored or
                exposed.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
