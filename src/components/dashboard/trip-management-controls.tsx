"use client";

import { useActionState } from "react";
import { Archive, LoaderCircle, RotateCcw, Trash2 } from "lucide-react";

import {
  archiveTripAction,
  changeTripStatusAction,
  deleteTripAction,
  unarchiveTripAction,
} from "@/app/actions/trips";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  nextTripStatuses,
  tripStatusLabel,
  type TripStatus,
} from "@/lib/trips/status";
import { initialTripState, type TripState } from "@/lib/trips/validation";

function StateMessage({ state }: { state: TripState }) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <p
      role={state.status === "error" ? "alert" : "status"}
      className={`text-xs leading-5 ${
        state.status === "error" ? "text-destructive" : "text-success"
      }`}
    >
      {state.message}
    </p>
  );
}

function StatusControl({
  tripId,
  status,
  archived,
}: {
  tripId: string;
  status: string;
  archived: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    changeTripStatusAction,
    initialTripState,
  );
  const options = archived ? [] : nextTripStatuses(status);

  return (
    <form action={formAction} key={`${status}-${archived}`} className="space-y-3">
      <input type="hidden" name="tripId" value={tripId} />
      <div className="space-y-2">
        <Label htmlFor="trip-status">Change status</Label>
        <Select
          name="status"
          defaultValue={status}
          disabled={archived || options.length === 0 || pending}
        >
          <SelectTrigger id="trip-status" className="w-full">
            <SelectValue placeholder="Choose a status" />
          </SelectTrigger>
          <SelectContent>
            {options.length > 0 ? (
              options.map((option: TripStatus) => (
                <SelectItem key={option} value={option}>
                  {tripStatusLabel(option)}
                </SelectItem>
              ))
            ) : (
              <SelectItem value={status} disabled>
                {archived ? "Unarchive to change" : "No further transitions"}
              </SelectItem>
            )}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {archived
            ? "Restore the trip before changing its lifecycle state."
            : "Allowed next steps are validated on the server."}
        </p>
      </div>
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={pending || options.length === 0}
        className="rounded-full"
      >
        {pending ? (
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
        ) : null}
        Update status
      </Button>
      <StateMessage state={state} />
    </form>
  );
}

function ArchiveControl({
  tripId,
  archived,
}: {
  tripId: string;
  archived: boolean;
}) {
  const action = archived ? unarchiveTripAction : archiveTripAction;
  const [state, formAction, pending] = useActionState(
    action,
    initialTripState,
  );

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="tripId" value={tripId} />
      <div>
        <p className="text-sm font-medium">
          {archived ? "Restore this trip" : "Archive this trip"}
        </p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          {archived
            ? "Return it to your active workspace without changing its status."
            : "Keep the data, but remove it from active dashboard counts."}
        </p>
      </div>
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={pending}
        className="rounded-full"
      >
        {pending ? (
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
        ) : archived ? (
          <RotateCcw data-icon="inline-start" aria-hidden="true" />
        ) : (
          <Archive data-icon="inline-start" aria-hidden="true" />
        )}
        {archived ? "Unarchive" : "Archive"}
      </Button>
      <StateMessage state={state} />
    </form>
  );
}

function DeleteControl({ tripId }: { tripId: string }) {
  const [state, formAction, pending] = useActionState(
    deleteTripAction,
    initialTripState,
  );

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="rounded-full border-destructive/30 text-destructive hover:bg-destructive/10"
          />
        }
      >
        <Trash2 data-icon="inline-start" aria-hidden="true" />
        Delete trip
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete this trip?</DialogTitle>
          <DialogDescription>
            This permanently removes the trip, invitations, preferences, votes,
            and recommendations. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="tripId" value={tripId} />
          <StateMessage state={state} />
          <DialogFooter showCloseButton>
            <DialogClose
              render={<Button variant="outline" type="button" />}
            >
              Cancel
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? (
                <LoaderCircle
                  className="size-4 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              Delete permanently
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TripManagementControls({
  tripId,
  status,
  archived,
}: {
  tripId: string;
  status: string;
  archived: boolean;
}) {
  return (
    <div className="space-y-6">
      <StatusControl tripId={tripId} status={status} archived={archived} />
      <div className="border-t border-border pt-5">
        <ArchiveControl tripId={tripId} archived={archived} />
      </div>
      <div className="border-t border-border pt-5">
        <DeleteControl tripId={tripId} />
      </div>
    </div>
  );
}
