"use client";

import { useActionState } from "react";
import { LoaderCircle, Send, Unplug } from "lucide-react";

import {
  publishShortlistAction,
  unpublishShortlistAction,
} from "@/app/actions/recommendations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ActionStateMessage } from "@/components/dashboard/recommendation-acceptance";
import { initialRecommendationState } from "@/lib/ai/types";

export function ShortlistPublisher({
  tripId,
  publishedAt,
  version,
  shortlistedCount,
  canChange,
}: {
  tripId: string;
  publishedAt: string | null;
  version: number;
  shortlistedCount: number;
  canChange: boolean;
}) {
  const [publishState, publishAction, publishPending] = useActionState(
    publishShortlistAction,
    initialRecommendationState,
  );
  const [unpublishState, unpublishAction, unpublishPending] = useActionState(
    unpublishShortlistAction,
    initialRecommendationState,
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Publish shortlist</CardTitle>
          <Badge variant={publishedAt ? "default" : "outline"}>
            {publishedAt ? `Live · v${version}` : "Draft"}
          </Badge>
        </div>
        <CardDescription>
          Participants only see destinations after publishing. Editing a live
          shortlist updates their view and sends a room notification.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">Shortlisted</span>
          <span className="font-medium">{shortlistedCount}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <form action={publishAction}>
            <input type="hidden" name="tripId" value={tripId} />
            <Button
              type="submit"
              size="sm"
              disabled={!canChange || shortlistedCount === 0 || publishPending}
            >
              {publishPending ? (
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send data-icon="inline-start" aria-hidden="true" />
              )}
              {publishedAt ? "Update participants" : "Publish to participants"}
            </Button>
          </form>
          {publishedAt ? (
            <form action={unpublishAction}>
              <input type="hidden" name="tripId" value={tripId} />
              <Button
                type="submit"
                variant="outline"
                size="sm"
                disabled={!canChange || unpublishPending}
              >
                {unpublishPending ? (
                  <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Unplug data-icon="inline-start" aria-hidden="true" />
                )}
                Unpublish
              </Button>
            </form>
          ) : null}
        </div>
        <ActionStateMessage state={publishState} />
        <ActionStateMessage state={unpublishState} />
      </CardContent>
    </Card>
  );
}
