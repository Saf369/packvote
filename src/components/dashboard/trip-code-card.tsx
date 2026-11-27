"use client";

import { Hash } from "lucide-react";

import { CopyButton } from "@/components/shared/copy-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTripId } from "@/hooks/use-trip-id";

export function TripCodeCard() {
  const tripId = useTripId();
  const participantPath = `/trip/${encodeURIComponent(tripId)}`;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Participant access</CardTitle>
          <Badge variant="secondary" className="text-[0.6rem]">
            Preview
          </Badge>
        </div>
        <CardDescription>
          Share this code or link with your travelers.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 px-3 py-2.5">
          <Hash className="size-4 text-ocean" aria-hidden="true" />
          <code className="min-w-0 flex-1 truncate font-mono text-sm font-semibold">
            {tripId}
          </code>
        </div>
        <CopyButton
          value={() => `${window.location.origin}${participantPath}`}
          label="Copy participant link"
          className="w-full"
        />
      </CardContent>
    </Card>
  );
}
