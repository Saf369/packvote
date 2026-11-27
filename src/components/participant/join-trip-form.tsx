"use client";

import { useRouter } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { tripCodeSchema } from "@/lib/validation/trip-code";

export function JoinTripForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = tripCodeSchema.safeParse({ code });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Enter a valid trip code.");
      return;
    }

    setError(null);
    setPending(true);
    router.push(`/trip/${encodeURIComponent(result.data.code)}`);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="trip-code">Trip code</Label>
        <Input
          id="trip-code"
          name="code"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            if (error) setError(null);
          }}
          placeholder="e.g. LISBON-2026"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "trip-code-error" : "trip-code-hint"}
          disabled={pending}
          className="h-11"
        />
        {error ? (
          <p
            id="trip-code-error"
            role="alert"
            className="text-xs font-medium text-destructive"
          >
            {error}
          </p>
        ) : (
          <p id="trip-code-hint" className="text-xs text-muted-foreground">
            Your organizer will share this code or a direct link.
          </p>
        )}
      </div>

      <Button type="submit" className="w-full rounded-full" disabled={pending}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogIn data-icon="inline-start" aria-hidden="true" />
        )}
        {pending ? "Opening trip…" : "Open trip page"}
      </Button>
    </form>
  );
}
