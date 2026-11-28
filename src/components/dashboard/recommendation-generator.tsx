"use client";

import { useActionState } from "react";
import { LoaderCircle, RefreshCw, Sparkles } from "lucide-react";

import { generateRecommendationsAction } from "@/app/actions/recommendations";
import { Button } from "@/components/ui/button";
import { initialRecommendationState } from "@/lib/ai/types";

export function RecommendationGenerator({
  tripId,
  canGenerate,
  reason,
  hasRecommendations,
}: {
  tripId: string;
  canGenerate: boolean;
  reason: string;
  hasRecommendations: boolean;
}) {
  const [state, action, pending] = useActionState(
    generateRecommendationsAction,
    initialRecommendationState,
  );

  return (
    <div className="space-y-3">
      <form action={action} className="space-y-3">
        <input type="hidden" name="tripId" value={tripId} />
        {hasRecommendations ? (
          <label className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
            <input
              type="checkbox"
              name="force"
              value="true"
              className="mt-0.5 size-4 rounded border-border accent-primary"
            />
            <span>
              Ignore the cached shortlist and call Gemini again. This uses
              additional API quota.
            </span>
          </label>
        ) : null}
        <Button
          type="submit"
          disabled={!canGenerate || pending}
          className="rounded-full"
        >
          {pending ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : hasRecommendations ? (
            <RefreshCw data-icon="inline-start" aria-hidden="true" />
          ) : (
            <Sparkles data-icon="inline-start" aria-hidden="true" />
          )}
          {pending
            ? "Generating…"
            : hasRecommendations
              ? "Regenerate shortlist"
              : "Generate recommendations"}
        </Button>
      </form>

      {!canGenerate ? (
        <p className="text-xs leading-5 text-muted-foreground">{reason}</p>
      ) : null}

      {state.status !== "idle" && state.message ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={`text-xs leading-5 ${
            state.status === "error" ? "text-destructive" : "text-success"
          }`}
        >
          {state.message}
        </p>
      ) : null}

      <p className="text-xs leading-5 text-muted-foreground">
        Only aggregate preferences leave this app. Gemini results are validated
        and scored by PackVote; costs are rough estimates, not live prices.
      </p>
    </div>
  );
}
