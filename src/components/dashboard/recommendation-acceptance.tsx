"use client";

import { useActionState } from "react";
import {
  Check,
  LoaderCircle,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";

import {
  removeRecommendationAction,
  restoreRecommendationAction,
  setRecommendationAcceptanceAction,
} from "@/app/actions/recommendations";
import { Button } from "@/components/ui/button";
import {
  initialRecommendationState,
  type RecommendationState,
} from "@/lib/ai/types";

function ActionMessage({ states }: { states: RecommendationState[] }) {
  const visible = states.filter((state) => state.status !== "idle" && state.message);
  if (visible.length === 0) return null;
  return (
    <div className="space-y-1">
      {visible.map((state, index) => (
        <p
          key={`${state.message}-${index}`}
          role={state.status === "error" ? "alert" : "status"}
          className={`text-xs leading-5 ${
            state.status === "error" ? "text-destructive" : "text-success"
          }`}
        >
          {state.message}
        </p>
      ))}
    </div>
  );
}

export function RecommendationAcceptance({
  tripId,
  destinationId,
  acceptedAt,
  status,
  publishedAt = null,
  canChange,
}: {
  tripId: string;
  destinationId: string;
  acceptedAt: string | null;
  status: string;
  publishedAt?: string | null;
  canChange: boolean;
}) {
  const [acceptState, acceptAction, acceptPending] = useActionState(
    setRecommendationAcceptanceAction,
    initialRecommendationState,
  );
  const [removeState, removeAction, removePending] = useActionState(
    removeRecommendationAction,
    initialRecommendationState,
  );
  const [restoreState, restoreAction, restorePending] = useActionState(
    restoreRecommendationAction,
    initialRecommendationState,
  );
  const rejected = status === "rejected";
  const accept = !acceptedAt;

  return (
    <div className="space-y-2">
      {publishedAt ? (
        <p className="text-xs font-medium text-success">Live for participants</p>
      ) : null}
      {rejected ? (
        <form action={restoreAction}>
          <input type="hidden" name="tripId" value={tripId} />
          <input type="hidden" name="destinationId" value={destinationId} />
          <Button type="submit" variant="outline" size="sm" disabled={!canChange || restorePending}>
            {restorePending ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RotateCcw data-icon="inline-start" aria-hidden="true" />
            )}
            Restore
          </Button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <form action={acceptAction}>
            <input type="hidden" name="tripId" value={tripId} />
            <input type="hidden" name="destinationId" value={destinationId} />
            <input type="hidden" name="intent" value={accept ? "accept" : "unaccept"} />
            <Button
              type="submit"
              variant={accept ? "default" : "outline"}
              size="sm"
              disabled={!canChange || acceptPending}
            >
              {acceptPending ? (
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              ) : accept ? (
                <Check data-icon="inline-start" aria-hidden="true" />
              ) : (
                <Undo2 data-icon="inline-start" aria-hidden="true" />
              )}
              {acceptPending ? "Saving…" : accept ? "Shortlist" : "Unshortlist"}
            </Button>
          </form>
          <form action={removeAction}>
            <input type="hidden" name="tripId" value={tripId} />
            <input type="hidden" name="destinationId" value={destinationId} />
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="text-destructive"
              disabled={!canChange || removePending}
            >
              {removePending ? (
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 data-icon="inline-start" aria-hidden="true" />
              )}
              Remove
            </Button>
          </form>
        </div>
      )}
      <ActionMessage states={[acceptState, removeState, restoreState]} />
    </div>
  );
}

/** Kept exported so the manual-add form can share the same state message style. */
export function ActionStateMessage({ state }: { state: RecommendationState }) {
  return <ActionMessage states={[state]} />;
}
