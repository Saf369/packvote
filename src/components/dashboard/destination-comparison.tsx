import type { ReactNode } from "react";
import { BedDouble, Compass, MapPin, Sparkles } from "lucide-react";

import { RecommendationAcceptance } from "@/components/dashboard/recommendation-acceptance";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ComparisonRow } from "@/lib/shortlist/types";

function formatUsd(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "Estimate unavailable";
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function OptionList({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <p className="text-[0.65rem] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      {items.length > 0 ? (
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {items.map((item) => (
            <li key={item}>
              <Badge variant="outline" className="font-normal">
                {item}
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-xs text-muted-foreground">Not supplied.</p>
      )}
    </div>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-border/70 pt-3">
      <p className="text-[0.65rem] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <div className="mt-1.5 text-sm leading-6 text-muted-foreground">{children}</div>
    </div>
  );
}

export function DestinationComparison({
  tripId,
  destinations,
  canChange,
}: {
  tripId: string;
  destinations: ComparisonRow[];
  canChange: boolean;
}) {
  if (destinations.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          No destinations to compare yet. Generate a shortlist or add one manually.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="overflow-x-auto pb-2">
      <div
        className="grid min-w-max gap-4"
        style={{
          gridTemplateColumns: `repeat(${destinations.length}, minmax(18rem, 1fr))`,
        }}
      >
        {destinations.map((destination, index) => (
          <Card key={destination.id} className="flex h-full flex-col">
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">#{index + 1}</Badge>
                <Badge
                  variant={
                    destination.status === "shortlisted" ? "default" : "outline"
                  }
                >
                  {destination.status}
                </Badge>
                {destination.isManual ? <Badge variant="secondary">Manual</Badge> : null}
                {destination.publishedAt ? (
                  <Badge variant="secondary">Published</Badge>
                ) : null}
              </div>
              <CardTitle className="mt-2 text-xl">{destination.name}</CardTitle>
              <CardDescription className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  {[destination.region, destination.country].filter(Boolean).join(", ") || "Location TBD"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  {formatUsd(destination.estimatedCostPerPerson)} per person
                </span>
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col space-y-3">
              <p className="text-sm leading-6 text-muted-foreground">
                {destination.description}
              </p>

              <Row label="Budget">
                <p className="font-medium text-foreground">
                  {formatUsd(destination.estimatedCostPerPerson)} estimate per person
                </p>
                <p className="text-xs">{destination.budgetDetail}</p>
              </Row>

              <Row label="Group compatibility">
                <p className="font-semibold text-ocean">
                  {destination.compatibilityScore.toFixed(1)}/100
                </p>
                <p className="text-xs">{destination.suitabilityExplanation}</p>
              </Row>

              <Row label="Activities">
                <OptionList label="" items={destination.activities} />
              </Row>

              <Row label="Travel feasibility">
                <p>{destination.feasibilityDetail}</p>
              </Row>

              <Row label="Accommodation">
                <p className="flex items-start gap-1.5">
                  <BedDouble className="mt-1 size-3.5 shrink-0" aria-hidden="true" />
                  {destination.accommodationOptions.length > 0
                    ? destination.accommodationOptions
                        .map(
                          (option) =>
                            `${option.type} (${formatUsd(option.estimatedNightlyCost)}/night estimate)`,
                        )
                        .join(" · ")
                    : "No accommodation options supplied."}
                </p>
              </Row>

              <OptionList label="Advantages" items={destination.advantages} />
              <OptionList label="Disadvantages" items={destination.disadvantages} />

              <div className="mt-auto border-t border-border pt-3">
                {destination.status === "rejected" ? (
                  <p className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Compass className="size-3.5" aria-hidden="true" />
                    Removed from comparison.
                  </p>
                ) : null}
                <RecommendationAcceptance
                  tripId={tripId}
                  destinationId={destination.id}
                  acceptedAt={
                    destination.status === "shortlisted" ||
                    destination.status === "selected"
                      ? "shortlisted"
                      : null
                  }
                  status={destination.status}
                  publishedAt={destination.publishedAt}
                  canChange={canChange}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
