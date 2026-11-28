import { BedDouble, MapPin, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ParticipantShortlist } from "@/lib/shortlist/types";

function formatUsd(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "Estimate unavailable";
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function formatPublishedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date);
}

function TagList({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="text-[0.65rem] font-semibold tracking-wide text-muted-foreground uppercase">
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

export function PublishedShortlist({ shortlist }: { shortlist: ParticipantShortlist }) {
  return (
    <section className="space-y-3" aria-labelledby="published-shortlist-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="published-shortlist-title" className="text-xl font-semibold tracking-tight">
            Published shortlist
          </h2>
          <p className="text-xs text-muted-foreground">
            Published {formatPublishedAt(shortlist.publishedAt)} · version {shortlist.version}
          </p>
        </div>
        <Badge variant="secondary">{shortlist.destinations.length} destinations</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shortlist.destinations.map((destination) => (
          <Card key={destination.id} className="h-full">
            <CardHeader>
              <CardTitle className="text-lg">{destination.name}</CardTitle>
              <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  {[destination.region, destination.country].filter(Boolean).join(", ") || "Location TBD"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  {destination.compatibilityScore.toFixed(1)}/100 fit
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm leading-6 text-muted-foreground">
                {destination.description}
              </p>

              <div className="rounded-lg border border-border/70 bg-muted/40 p-3">
                <p className="text-[0.65rem] font-semibold tracking-wide text-muted-foreground uppercase">
                  Estimated cost per person
                </p>
                <p className="mt-1 text-lg font-semibold text-ocean">
                  {formatUsd(destination.estimatedCostPerPerson)}
                </p>
                <p className="text-[0.65rem] text-muted-foreground">
                  Estimate only · not a live price
                </p>
              </div>

              <TagList label="Activities" items={destination.activities} />

              <div>
                <p className="text-[0.65rem] font-semibold tracking-wide text-muted-foreground uppercase">
                  Accommodation (estimates)
                </p>
                <p className="mt-1.5 flex items-start gap-1.5 text-sm leading-6 text-muted-foreground">
                  <BedDouble className="mt-1 size-3.5 shrink-0" aria-hidden="true" />
                  {destination.accommodationOptions.length > 0
                    ? destination.accommodationOptions
                        .map(
                          (option) =>
                            `${option.type} (${formatUsd(option.estimatedNightlyCost)}/night)`,
                        )
                        .join(" · ")
                    : "No accommodation options supplied."}
                </p>
              </div>

              <TagList label="Advantages" items={destination.advantages} />
              <TagList label="Disadvantages" items={destination.disadvantages} />

              {destination.suitabilityExplanation ? (
                <p className="border-t border-border pt-3 text-xs leading-5 text-muted-foreground">
                  {destination.suitabilityExplanation}
                </p>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
