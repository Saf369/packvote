import {
  AlertTriangle,
  BedDouble,
  Compass,
  MapPin,
  Sparkles,
} from "lucide-react";

import { RecommendationAcceptance } from "@/components/dashboard/recommendation-acceptance";
import { EmptyState } from "@/components/shared/empty-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  RecommendationRecord,
  ScoreBreakdown,
  ScoreComponent,
} from "@/lib/ai/types";

const COMPONENT_LABELS: Record<string, string> = {
  budget: "Budget",
  date: "Dates",
  interest: "Interests",
  feasibility: "Feasibility",
  accommodation: "Accommodation",
};

function formatUsd(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "Estimate unavailable";
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function OptionList({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <li key={item}>
            <Badge variant="outline" className="font-normal">
              {item}
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RecommendationList({
  tripId,
  recommendations,
  canChangeAcceptance,
}: {
  tripId: string;
  recommendations: RecommendationRecord[];
  canChangeAcceptance: boolean;
}) {
  if (recommendations.length === 0) {
    return (
      <EmptyState
        icon={Compass}
        title="No recommendations yet"
        description="Once preferences are complete or collection is closed, generate a shortlist of five destinations with Gemini."
      />
    );
  }

  return (
    <div className="space-y-5">
      {recommendations.map((recommendation, index) => {
        const breakdown = recommendation.scoreBreakdown as ScoreBreakdown | null;
        const components = breakdown?.components
          ? (Object.entries(breakdown.components) as Array<
              [string, ScoreComponent]
            >)
          : [];
        const accepted = Boolean(recommendation.acceptedAt);

        return (
          <Card key={recommendation.id}>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">#{index + 1}</Badge>
                    <Badge variant={accepted ? "default" : "outline"}>
                      {accepted ? "Shortlisted" : recommendation.status}
                    </Badge>
                    {recommendation.isManual ? (
                      <Badge variant="secondary">Manual</Badge>
                    ) : null}
                    {recommendation.publishedAt ? (
                      <Badge variant="secondary">Published</Badge>
                    ) : null}
                  </div>
                  <CardTitle className="mt-2 text-xl">
                    {recommendation.name}
                  </CardTitle>
                  <CardDescription className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      {[recommendation.region, recommendation.country]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      {formatUsd(recommendation.estimatedCostPerPerson)} per
                      person (estimate)
                    </span>
                  </CardDescription>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-bold tracking-tight text-ocean">
                    {recommendation.compatibilityScore.toFixed(1)}
                  </p>
                  <p className="text-[0.65rem] tracking-wide text-muted-foreground uppercase">
                    Compatibility
                  </p>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              <p className="text-sm leading-6 text-muted-foreground">
                {recommendation.description}
              </p>

              {components.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-5">
                  {components.map(([key, component]) => (
                    <div
                      key={key}
                      className="rounded-lg border border-border/70 bg-muted/40 p-2.5"
                    >
                      <p className="text-[0.65rem] tracking-wide text-muted-foreground uppercase">
                        {COMPONENT_LABELS[key] ?? key}
                      </p>
                      <p className="mt-1 text-sm font-semibold">
                        {component.score}/100
                      </p>
                      <p className="text-[0.65rem] text-muted-foreground">
                        {Math.round(component.weight * 100)}% weight
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}

              {breakdown?.explanation ? (
                <div>
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Why this score
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {breakdown.explanation}
                  </p>
                </div>
              ) : null}

              <div className="grid gap-4 md:grid-cols-2">
                <OptionList label="Suggested activities" items={recommendation.activities} />
                <OptionList label="Advantages" items={recommendation.advantages} />
                <OptionList label="Drawbacks" items={recommendation.disadvantages} />
                <div>
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Accommodation (estimates)
                  </p>
                  <p className="mt-1.5 flex items-start gap-1.5 text-sm leading-6 text-muted-foreground">
                    <BedDouble className="mt-1 size-3.5 shrink-0" aria-hidden="true" />
                    {recommendation.accommodationOptions.length > 0
                      ? recommendation.accommodationOptions
                          .map(
                            (option) =>
                              `${option.type} (${formatUsd(option.estimatedNightlyCost)}/night)`,
                          )
                          .join(" · ")
                      : "No accommodation options supplied."}
                  </p>
                </div>
              </div>

              {recommendation.suitabilityExplanation ? (
                <div>
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Suitability
                  </p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    {recommendation.suitabilityExplanation}
                  </p>
                </div>
              ) : null}

              {recommendation.potentialConflicts.length > 0 ? (
                <Alert variant="destructive">
                  <AlertTriangle aria-hidden="true" />
                  <AlertTitle>Potential conflicts</AlertTitle>
                  <AlertDescription>
                    <ul className="list-disc space-y-1 pl-4">
                      {recommendation.potentialConflicts.map((conflict) => (
                        <li key={conflict}>{conflict}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <p className="text-xs text-muted-foreground">
                  {recommendation.isManual
                    ? "Added by organizer · deterministic score"
                    : `Generated with ${recommendation.model ?? "Gemini"} · prompt v${recommendation.promptVersion ?? "?"}/${recommendation.promptVariant ?? "control"}`}
                </p>
                <RecommendationAcceptance
                  tripId={tripId}
                  destinationId={recommendation.id}
                  acceptedAt={recommendation.acceptedAt}
                  status={recommendation.status}
                  publishedAt={recommendation.publishedAt}
                  canChange={canChangeAcceptance}
                />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
