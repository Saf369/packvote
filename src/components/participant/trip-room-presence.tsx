"use client";

import { Radio } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTripRoom } from "@/hooks/use-trip-room";
import type { RoomEvent } from "@/lib/realtime/types";

const eventLabels: Record<string, string> = {
  preferences_progress: "Preference progress updated",
  preferences_closed: "Preference collection closed",
  preferences_reopened: "Preference collection reopened",
  vote_cast: "A vote was cast",
  voting_closed: "Voting closed",
  destination_selected: "Destination selected",
  shortlist_published: "Shortlist published",
  shortlist_updated: "Shortlist updated",
  participant_joined: "A traveler joined",
  participant_left: "A traveler left",
};

export function TripRoomPresence({
  tripId,
  onEvent,
}: {
  tripId: string;
  onEvent?: (event: RoomEvent) => void;
}) {
  const { status, participants, lastEvent } = useTripRoom(tripId, onEvent);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Live trip room</CardTitle>
          <Badge variant={status === "connected" ? "secondary" : "outline"}>
            {status}
          </Badge>
        </div>
        <CardDescription>
          Presence and updates are coordinated by this trip&apos;s Durable Object.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="flex items-center gap-2 text-sm">
          <Radio className="size-4 text-ocean" aria-hidden="true" />
          {participants.length} connected participant{participants.length === 1 ? "" : "s"}
        </p>
        {participants.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {participants.map((participant) => (
              <li key={participant.connectionId}>
                <Badge variant="outline" className="rounded-full">
                  {participant.displayName}
                </Badge>
              </li>
            ))}
          </ul>
        ) : null}
        {lastEvent ? (
          <p className="text-xs text-muted-foreground">
            Latest: {eventLabels[lastEvent.type] ?? lastEvent.type}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
