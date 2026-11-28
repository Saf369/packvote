"use client";

import { useActionState } from "react";
import { Loader2, Lock, Unlock } from "lucide-react";

import {
  closePreferenceCollectionAction,
  reopenPreferenceCollectionAction,
} from "@/app/actions/preferences";
import { Button } from "@/components/ui/button";
import {
  initialPreferenceCollectionState,
} from "@/lib/preferences/types";

export function PreferenceCollectionControls({
  tripId,
  closedAt,
}: {
  tripId: string;
  closedAt: string | null;
}) {
  const [closeState, closeAction, closePending] = useActionState(
    closePreferenceCollectionAction,
    initialPreferenceCollectionState,
  );
  const [openState, openAction, openPending] = useActionState(
    reopenPreferenceCollectionAction,
    initialPreferenceCollectionState,
  );

  const isClosed = Boolean(closedAt);
  const state = isClosed ? openState : closeState;
  const pending = isClosed ? openPending : closePending;

  return (
    <div className="space-y-3">
      <form action={isClosed ? openAction : closeAction}>
        <input type="hidden" name="tripId" value={tripId} />
        <Button
          type="submit"
          variant={isClosed ? "outline" : "destructive"}
          className="w-full rounded-full sm:w-auto"
          disabled={pending}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : isClosed ? (
            <Unlock data-icon="inline-start" aria-hidden="true" />
          ) : (
            <Lock data-icon="inline-start" aria-hidden="true" />
          )}
          {pending
            ? "Updating…"
            : isClosed
              ? "Reopen collection"
              : "Close collection"}
        </Button>
      </form>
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
        Closing locks every survey immediately. Reopening lets travelers edit
        and submit again.
      </p>
    </div>
  );
}
