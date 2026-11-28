"use client";

import { useActionState } from "react";
import { CalendarClock, Loader2, Trash2, UserX } from "lucide-react";

import {
  removeParticipantAction,
  revokeInvitationAction,
} from "@/app/actions/invitations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  initialInvitationState,
  type InvitationState,
} from "@/lib/invitations/validation";

type ParticipantListRow = {
  id: string;
  name: string;
  email: string | null;
  status: "invited" | "joined" | "declined";
  joinedAt: string | null;
  invitationId: string | null;
  invitationExpiresAt: string | null;
  invitationState: "active" | "expired" | "revoked" | "none";
};

function formatDate(value: string | null) {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not set";
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function participantStatus(status: ParticipantListRow["status"]) {
  if (status === "joined") {
    return { label: "Joined", variant: "secondary" as const };
  }
  if (status === "invited") {
    return { label: "Invited", variant: "outline" as const };
  }
  return { label: "Access revoked", variant: "destructive" as const };
}

function invitationStatus(state: ParticipantListRow["invitationState"]) {
  if (state === "active") return { label: "Link active", variant: "secondary" as const };
  if (state === "expired") return { label: "Link expired", variant: "outline" as const };
  if (state === "revoked") return { label: "Link revoked", variant: "destructive" as const };
  return { label: "No link", variant: "outline" as const };
}

function StateMessage({ state }: { state: InvitationState }) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <p
      role={state.status === "error" ? "alert" : "status"}
      className={`col-span-full text-xs leading-5 ${
        state.status === "error" ? "text-destructive" : "text-success"
      }`}
    >
      {state.message}
    </p>
  );
}

function RevokeInvitationButton({
  tripId,
  invitationId,
  disabled,
}: {
  tripId: string;
  invitationId: string | null;
  disabled: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    revokeInvitationAction,
    initialInvitationState,
  );

  return (
    <form action={formAction} className="grid gap-2">
      <input type="hidden" name="tripId" value={tripId} />
      <input type="hidden" name="invitationId" value={invitationId ?? ""} />
      <Button
        type="submit"
        size="xs"
        variant="outline"
        disabled={pending || disabled}
      >
        {pending ? (
          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        ) : (
          <UserX aria-hidden="true" />
        )}
        Revoke
      </Button>
      <StateMessage state={state} />
    </form>
  );
}

function RemoveParticipantButton({
  tripId,
  participantId,
  name,
}: {
  tripId: string;
  participantId: string;
  name: string;
}) {
  const [state, formAction, pending] = useActionState(
    removeParticipantAction,
    initialInvitationState,
  );

  return (
    <form
      action={formAction}
      className="grid gap-2"
      onSubmit={(event) => {
        if (!window.confirm(`Remove ${name} from this trip?`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="tripId" value={tripId} />
      <input type="hidden" name="participantId" value={participantId} />
      <Button
        type="submit"
        size="xs"
        variant="destructive"
        disabled={pending}
      >
        {pending ? (
          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        ) : (
          <Trash2 aria-hidden="true" />
        )}
        Remove
      </Button>
      <StateMessage state={state} />
    </form>
  );
}

export function ParticipantList({
  tripId,
  participants,
  participantLimit,
}: {
  tripId: string;
  participants: ParticipantListRow[];
  participantLimit: number;
}) {
  if (participants.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-background px-4 py-8 text-center text-sm text-muted-foreground">
        No travelers yet. Create an invitation to add the first participant.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {participants.length} of {participantLimit} participant slots used.
      </p>
      <ul className="space-y-3">
        {participants.map((participant) => {
          const status = participantStatus(participant.status);
          const invite = invitationStatus(participant.invitationState);
          return (
            <li
              key={participant.id}
              className="grid gap-3 rounded-xl border border-border bg-background p-3 sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold">{participant.name}</p>
                  <Badge variant={status.variant}>{status.label}</Badge>
                  <Badge variant={invite.variant}>{invite.label}</Badge>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {participant.email ?? "No email provided"}
                </p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    {participant.joinedAt
                      ? `Joined ${formatDate(participant.joinedAt)}`
                      : "Not joined yet"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="size-3" aria-hidden="true" />
                    Link expires {formatDate(participant.invitationExpiresAt)}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                <RevokeInvitationButton
                  tripId={tripId}
                  invitationId={participant.invitationId}
                  disabled={participant.invitationState === "revoked"}
                />
                <RemoveParticipantButton
                  tripId={tripId}
                  participantId={participant.id}
                  name={participant.name}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
