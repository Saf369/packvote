"use client";

import { useState } from "react";
import { Radio } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTripRoom } from "@/hooks/use-trip-room";

type Counts = {
  submitted: number;
  total: number;
  pending: number;
};

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function PreferenceProgress({
  tripId,
  initialCounts,
  closedAt,
}: {
  tripId: string;
  initialCounts: Counts;
  closedAt: string | null;
}) {
  const [liveCounts, setLiveCounts] = useState<Counts | null>(null);
  const [liveClosed, setLiveClosed] = useState<boolean | null>(null);
  const { status } = useTripRoom(tripId, (event) => {
    if (event.type === "preferences_progress") {
      const { submitted, total, pending } = event.payload;
      if (isCount(submitted) && isCount(total) && isCount(pending)) {
        setLiveCounts({ submitted, total, pending });
      }
    }
    if (event.type === "preferences_closed") setLiveClosed(true);
    if (event.type === "preferences_reopened") setLiveClosed(false);
  });

  const counts = liveCounts ?? initialCounts;
  const closed = closedAt ? true : (liveClosed ?? false);
  const percent = counts.total === 0 ? 0 : Math.round((counts.submitted / counts.total) * 100);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Collection progress</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant={closed ? "secondary" : "default"}>
              {closed ? "Closed" : "Open"}
            </Badge>
            <Badge variant="outline" className="gap-1 text-[0.6rem]">
              <Radio className="size-3" aria-hidden="true" />
              {status}
            </Badge>
          </div>
        </div>
        <CardDescription>
          Live counts come from the trip room. Private answers are never broadcast.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-3xl font-bold tracking-tight">{percent}%</p>
            <p className="text-xs text-muted-foreground">surveys submitted</p>
          </div>
          <p className="text-sm font-medium">
            {counts.submitted} of {counts.total}
          </p>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-ocean transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-muted/50 p-3">
            <p className="text-lg font-semibold">{counts.submitted}</p>
            <p className="text-xs text-muted-foreground">Submitted</p>
          </div>
          <div className="rounded-xl bg-muted/50 p-3">
            <p className="text-lg font-semibold">{counts.pending}</p>
            <p className="text-xs text-muted-foreground">Pending</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
