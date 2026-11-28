"use client";

import { useActionState } from "react";
import { LoaderCircle, Plus } from "lucide-react";

import { addManualDestinationAction } from "@/app/actions/recommendations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TRAVEL_COMPLEXITY } from "@/lib/ai/constants.mjs";
import {
  ACCOMMODATION_OPTIONS,
  INTEREST_OPTIONS,
} from "@/lib/preferences/validation.mjs";
import { initialRecommendationState } from "@/lib/ai/types";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-destructive">{message}</p>;
}

export function ManualDestinationForm({
  tripId,
  canChange,
}: {
  tripId: string;
  canChange: boolean;
}) {
  const [state, action, pending] = useActionState(
    addManualDestinationAction,
    initialRecommendationState,
  );
  const errors = state.fieldErrors ?? {};

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add a destination manually</CardTitle>
        <CardDescription>
          Organizer-added destinations are scored deterministically from the
          group&apos;s aggregate preferences. No Gemini call or live pricing is
          used.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="grid gap-4">
          <input type="hidden" name="tripId" value={tripId} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="manual-name">Destination</Label>
              <Input id="manual-name" name="name" placeholder="Lisbon" required maxLength={160} />
              <FieldError message={errors.name} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="manual-region">Region</Label>
                <Input id="manual-region" name="region" placeholder="Iberia" maxLength={120} />
                <FieldError message={errors.region} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-country">Country</Label>
                <Input id="manual-country" name="country" placeholder="Portugal" required maxLength={120} />
                <FieldError message={errors.country} />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="manual-description">Summary</Label>
            <Textarea
              id="manual-description"
              name="description"
              rows={3}
              maxLength={1200}
              placeholder="Why this destination is worth considering."
              required
            />
            <FieldError message={errors.description} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="manual-cost">Estimated cost per person (USD)</Label>
              <Input
                id="manual-cost"
                name="estimatedCostPerPerson"
                type="number"
                min="0"
                step="0.01"
                placeholder="850"
                required
              />
              <p className="text-xs text-muted-foreground">Estimate only — not a live price.</p>
              <FieldError message={errors.estimatedCostPerPerson} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-nightly">Estimated nightly stay (USD)</Label>
              <Input
                id="manual-nightly"
                name="estimatedNightlyCost"
                type="number"
                min="0"
                step="0.01"
                placeholder="120"
                required
              />
              <FieldError message={errors.estimatedNightlyCost} />
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="manual-activities">Activities (one per line)</Label>
              <Textarea id="manual-activities" name="activities" rows={4} required />
              <FieldError message={errors.activities} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-advantages">Advantages (one per line)</Label>
              <Textarea id="manual-advantages" name="advantages" rows={4} required />
              <FieldError message={errors.advantages} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-disadvantages">Disadvantages (one per line)</Label>
              <Textarea id="manual-disadvantages" name="disadvantages" rows={4} required />
              <FieldError message={errors.disadvantages} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-fit">Why it fits the group</Label>
              <Textarea id="manual-fit" name="suitabilityExplanation" rows={4} required />
              <FieldError message={errors.suitabilityExplanation} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="manual-months">Best months (numbers, comma separated)</Label>
              <Input id="manual-months" name="bestMonths" placeholder="4, 5, 9" required />
              <FieldError message={errors.bestMonths} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-complexity">Travel complexity</Label>
              <select
                id="manual-complexity"
                name="travelComplexity"
                defaultValue="medium"
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm outline-none"
              >
                {TRAVEL_COMPLEXITY.map((value) => (
                  <option key={value} value={value}>
                    {value[0].toUpperCase()}
                    {value.slice(1)}
                  </option>
                ))}
              </select>
              <FieldError message={errors.travelComplexity} />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Accommodation types</legend>
            <div className="flex flex-wrap gap-2">
              {ACCOMMODATION_OPTIONS.map((option) => (
                <label key={option} className="flex items-center gap-1.5 text-xs">
                  <input type="checkbox" name="accommodationTypes" value={option} className="accent-primary" />
                  {option}
                </label>
              ))}
            </div>
            <FieldError message={errors.accommodationTypes} />
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Group interests</legend>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((option) => (
                <label key={option} className="flex items-center gap-1.5 text-xs">
                  <input type="checkbox" name="interestTags" value={option} className="accent-primary" />
                  {option}
                </label>
              ))}
            </div>
            <FieldError message={errors.interestTags} />
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="manual-conflicts">Known conflicts (optional, one per line)</Label>
            <Textarea id="manual-conflicts" name="potentialConflicts" rows={2} />
            <FieldError message={errors.potentialConflicts} />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="sm" disabled={!canChange || pending}>
              {pending ? (
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Plus data-icon="inline-start" aria-hidden="true" />
              )}
              {pending ? "Scoring…" : "Add to shortlist"}
            </Button>
            {state.status !== "idle" && state.message ? (
              <Badge variant={state.status === "error" ? "destructive" : "secondary"}>
                {state.message}
              </Badge>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
