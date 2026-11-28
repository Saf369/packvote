"use client";

import { useActionState } from "react";
import { Loader2, TicketCheck } from "lucide-react";

import { joinTripAction } from "@/app/actions/participant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { initialAuthState } from "@/lib/auth/validation";

export function InviteTokenForm({ initialToken }: { initialToken?: string } = {}) {
  const [state, formAction, pending] = useActionState(
    joinTripAction,
    initialAuthState,
  );
  const tokenError = state.errors?.token?.[0];

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.message ? (
        <p
          role="status"
          aria-live="polite"
          className={
            state.status === "error"
              ? "text-xs font-medium text-destructive"
              : "text-xs font-medium text-success"
          }
        >
          {state.message}
        </p>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="invite-token">Invitation token</Label>
        {initialToken ? (
          <p className="text-xs font-medium text-success">
            Invitation link detected — your token is ready.
          </p>
        ) : null}
        <Input
          id="invite-token"
          name="token"
          className="h-11 font-mono text-xs"
          placeholder="Paste the token from your invite link"
          defaultValue={initialToken}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={tokenError ? true : undefined}
          aria-describedby={tokenError ? "invite-token-error" : undefined}
          disabled={pending}
          required
        />
        {tokenError ? (
          <p id="invite-token-error" role="alert" className="text-xs font-medium text-destructive">
            {tokenError}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            The token is stored only as a hash; the raw value stays in an
            HttpOnly cookie after you join.
          </p>
        )}
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full rounded-full"
        disabled={pending}
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <TicketCheck data-icon="inline-start" aria-hidden="true" />
        )}
        {pending ? "Joining…" : "Join with invite token"}
      </Button>
    </form>
  );
}
