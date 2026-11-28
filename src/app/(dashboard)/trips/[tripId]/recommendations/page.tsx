import Link from "next/link";
import { AlertCircle, Compass, Info, Sparkles } from "lucide-react";

import { RecommendationGenerator } from "@/components/dashboard/recommendation-generator";
import { RecommendationList } from "@/components/dashboard/recommendation-list";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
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
import { getRecommendationDashboard } from "@/lib/auth/dal";
import { tripStatusLabel, type TripStatus } from "@/lib/trips/status";

export function generateStaticParams() {
  return [{ tripId: "preview" }];
}

function formatTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date);
}

export default async function TripRecommendationsPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;

  if (tripId === "preview") {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="AI recommendations"
          title="Destination shortlist"
          description="Generate scored destination ideas from aggregate group preferences. Connect a real trip to see stored results."
        />
        <EmptyState
          icon={Compass}
          title="No trip connected to this preview"
          description="Open a real trip after collecting preferences to generate and review a Gemini-powered shortlist. Individual survey answers are never sent to the model."
          action={
            <Button
              className="rounded-full"
              render={<Link href="/dashboard" />}
            >
              Back to dashboard
            </Button>
          }
        />
      </div>
    );
  }

  const data = await getRecommendationDashboard(tripId);
  const lockedLifecycle =
    data.tripStatus === "voting" || data.tripStatus === "completed";
  const canChangeAcceptance = !data.archivedAt && !lockedLifecycle;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`AI recommendations · ${data.tripName}`}
        title="Destination shortlist"
        description="Review five destinations shaped by the group's aggregate preferences. Costs are model estimates, not live prices."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="outline">
              {tripStatusLabel(data.tripStatus as TripStatus)}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              render={<Link href={`/trips/${tripId}/compare`} />}
            >
              Compare
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Generate shortlist</CardTitle>
              <CardDescription>
                Gemini receives only aggregate budgets, dates, interests, and
                constraints. PackVote computes every compatibility score.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RecommendationGenerator
                tripId={tripId}
                canGenerate={data.readiness.canGenerate}
                reason={data.readiness.reason}
                hasRecommendations={data.recommendations.length > 0}
              />
            </CardContent>
          </Card>

          <RecommendationList
            tripId={tripId}
            recommendations={data.recommendations}
            canChangeAcceptance={canChangeAcceptance}
          />
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Collection status</CardTitle>
              <CardDescription>
                Generation needs every joined traveler to submit, or an explicit
                closure.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Submitted</span>
                <span className="font-medium">
                  {data.readiness.submitted}/{data.readiness.total}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Collection</span>
                <Badge variant={data.readiness.closed ? "secondary" : "outline"}>
                  {data.readiness.closed ? "Closed" : "Open"}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Starting from</span>
                <span className="truncate font-medium">
                  {data.startingLocation || "Not set"}
                </span>
              </div>
              <p className="rounded-lg bg-muted/60 p-3 text-xs leading-5 text-muted-foreground">
                {data.readiness.reason}
              </p>
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>
                  {data.acceptedCount} destination
                  {data.acceptedCount === 1 ? "" : "s"} shortlisted.
                </p>
                <p>
                  {data.shortlist.publishedAt
                    ? `Published to participants · v${data.shortlist.version}`
                    : "Not published to participants yet."}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Last generation</CardTitle>
              <CardDescription>
                Prompt, model, token, and latency metadata stored in D1.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {data.latestGeneration ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Status</span>
                    <Badge
                      variant={
                        data.latestGeneration.status === "success"
                          ? "default"
                          : "destructive"
                      }
                    >
                      {data.latestGeneration.status}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Prompt</p>
                    <p className="font-medium">
                      {data.latestGeneration.promptName} v
                      {data.latestGeneration.promptVersion}/
                      {data.latestGeneration.promptVariant}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Selection: {data.latestGeneration.promptSelection}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Model</p>
                    <p className="truncate font-medium">
                      {data.latestGeneration.model}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-border p-2">
                      <p className="text-[0.65rem] text-muted-foreground uppercase">
                        Input tokens
                      </p>
                      <p className="font-semibold">
                        {data.latestGeneration.inputTokens}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border p-2">
                      <p className="text-[0.65rem] text-muted-foreground uppercase">
                        Output tokens
                      </p>
                      <p className="font-semibold">
                        {data.latestGeneration.outputTokens}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border p-2">
                      <p className="text-[0.65rem] text-muted-foreground uppercase">
                        Latency
                      </p>
                      <p className="font-semibold">
                        {data.latestGeneration.latencyMs} ms
                      </p>
                    </div>
                    <div className="rounded-lg border border-border p-2">
                      <p className="text-[0.65rem] text-muted-foreground uppercase">
                        Attempts
                      </p>
                      <p className="font-semibold">
                        {data.latestGeneration.attempts}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {data.latestGeneration.destinationCount} destinations linked
                    · cost ${data.latestGeneration.estimatedCost.toFixed(6)} at
                    configured rates
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatTimestamp(data.latestGeneration.createdAt)}
                  </p>
                  {data.latestGeneration.errorMessage ? (
                    <Alert variant="destructive">
                      <AlertCircle aria-hidden="true" />
                      <AlertTitle>Generation failed</AlertTitle>
                      <AlertDescription>
                        {data.latestGeneration.errorMessage}
                      </AlertDescription>
                    </Alert>
                  ) : null}
                </>
              ) : (
                <p className="text-xs leading-5 text-muted-foreground">
                  No Gemini run has been recorded for this trip yet.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Privacy and cost</CardTitle>
              <CardDescription>
                How the recommendation engine handles group data.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-xs leading-5 text-muted-foreground">
                <li className="flex gap-2">
                  <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  Only aggregate counts and ranges are sent to Gemini.
                </li>
                <li className="flex gap-2">
                  <Sparkles className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  Identical requests are reused until preferences change.
                </li>
                <li className="flex gap-2">
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  Cost figures are estimates and are never presented as live
                  prices.
                </li>
              </ul>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
