"use client";

import { useActionState } from "react";
import { Info, Link2, Loader2, UserPlus } from "lucide-react";

import { createInvitationAction } from "@/app/actions/invitations";
import { CopyButton } from "@/components/shared/copy-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  INVITATION_EXPIRY_OPTIONS,
  initialInvitationState,
} from "@/lib/invitations/validation";
import {
  ShareInvitationButton,
  WhatsAppInvitationButton,
} from "./share-invitation-button";

export function InvitationManager({ tripId }: { tripId: string }) {
  const [state, formAction, pending] = useActionState(
    createInvitationAction,
    initialInvitationState,
  );
  const errors = state.errors ?? {};
  const invitePath = state.status === "success" ? state.invitePath : undefined;

  return (
    <div className="space-y-5">
      <form action={formAction} className="space-y-4" noValidate>
        <input type="hidden" name="tripId" value={tripId} />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`invite-name-${tripId}`}>Traveler name</Label>
            <Input
              id={`invite-name-${tripId}`}
              name="name"
              placeholder="e.g. Alex Rivera"
              autoComplete="name"
              disabled={pending}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? `invite-name-error-${tripId}` : undefined}
            />
            {errors.name ? (
              <p
                id={`invite-name-error-${tripId}`}
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.name[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`invite-email-${tripId}`}>
              Email <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id={`invite-email-${tripId}`}
              name="email"
              type="email"
              placeholder="alex@example.com"
              autoComplete="email"
              disabled={pending}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? `invite-email-error-${tripId}` : undefined}
            />
            {errors.email ? (
              <p
                id={`invite-email-error-${tripId}`}
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.email[0]}
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Invitation expiry</Label>
          <Select name="expiresInDays" defaultValue="7" disabled={pending}>
            <SelectTrigger className="w-full sm:max-w-xs">
              <SelectValue placeholder="Choose an expiry" />
            </SelectTrigger>
            <SelectContent>
              {INVITATION_EXPIRY_OPTIONS.map((days) => (
                <SelectItem key={days} value={String(days)}>
                  {days} day{days === 1 ? "" : "s"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.expiresInDays ? (
            <p role="alert" className="text-xs font-medium text-destructive">
              {errors.expiresInDays[0]}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              The link stops working automatically after this window.
            </p>
          )}
        </div>

        <Button type="submit" disabled={pending} className="rounded-full">
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus data-icon="inline-start" aria-hidden="true" />
          )}
          {pending ? "Creating invitation…" : "Create invitation"}
        </Button>

        {state.message ? (
          <p
            role={state.status === "error" ? "alert" : "status"}
            className={`text-xs leading-5 ${
              state.status === "error" ? "text-destructive" : "text-success"
            }`}
          >
            {state.message}
          </p>
        ) : null}
      </form>

      {invitePath ? (
        <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            <Link2 className="size-3.5 text-ocean" aria-hidden="true" />
            Shareable invitation link
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              readOnly
              value={invitePath}
              className="h-10 font-mono text-xs"
              onFocus={(event) => event.currentTarget.select()}
              aria-label="Generated invitation link"
            />
            <CopyButton
              value={() => `${window.location.origin}${invitePath}`}
              label="Copy link"
              size="default"
              className="shrink-0"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <ShareInvitationButton path={invitePath} />
            <WhatsAppInvitationButton path={invitePath} />
          </div>
          <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0 text-ocean" aria-hidden="true" />
            This raw token is shown only once. D1 stores its SHA-256 hash, so
            revoke and recreate the invitation if the link is lost.
          </p>
        </div>
      ) : null}
    </div>
  );
}
