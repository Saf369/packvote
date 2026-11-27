"use client";

import { useActionState } from "react";
import { LoaderCircle } from "lucide-react";

import {
  createTripAction,
  updateTripAction,
} from "@/app/actions/trips";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import {
  TRIP_CATEGORIES,
  initialTripState,
  type TripFieldErrors,
  type TripFormValues,
  type TripState,
} from "@/lib/trips/validation";

type TripFormAction = (
  state: TripState,
  formData: FormData,
) => Promise<TripState>;

const emptyValues: TripFormValues = {
  name: "",
  description: "",
  startingLocation: "",
  budgetMin: "",
  budgetMax: "",
  startDate: "",
  endDate: "",
  participantLimit: "10",
  preferredDestinations: [],
  additionalRequirements: "",
};

function FieldError({
  errors,
  name,
}: {
  errors?: TripFieldErrors;
  name: keyof TripFormValues;
}) {
  const message = errors?.[name]?.[0];
  if (!message) return null;
  return (
    <p className="text-xs font-medium text-destructive" role="alert">
      {message}
    </p>
  );
}

function Section({
  step,
  title,
  description,
  children,
}: {
  step: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="border-b border-border pb-4">
        <div className="flex items-start gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ocean/10 text-xs font-bold text-ocean ring-1 ring-ocean/20">
            {step}
          </span>
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-5">{children}</CardContent>
    </Card>
  );
}

export function TripForm({
  mode,
  tripId,
  defaults = emptyValues,
}: {
  mode: "create" | "edit";
  tripId?: string;
  defaults?: TripFormValues;
}) {
  const action: TripFormAction =
    mode === "create" ? createTripAction : updateTripAction;
  const [state, formAction, pending] = useActionState(action, initialTripState);
  const values: TripFormValues = {
    name: state.values?.name ?? defaults.name,
    description: state.values?.description ?? defaults.description,
    startingLocation:
      state.values?.startingLocation ?? defaults.startingLocation,
    budgetMin: state.values?.budgetMin ?? defaults.budgetMin,
    budgetMax: state.values?.budgetMax ?? defaults.budgetMax,
    startDate: state.values?.startDate ?? defaults.startDate,
    endDate: state.values?.endDate ?? defaults.endDate,
    participantLimit:
      state.values?.participantLimit ?? defaults.participantLimit,
    preferredDestinations:
      state.values?.preferredDestinations ?? defaults.preferredDestinations,
    additionalRequirements:
      state.values?.additionalRequirements ?? defaults.additionalRequirements,
  };

  return (
    <form action={formAction} className="space-y-5">
      {mode === "edit" ? (
        <input type="hidden" name="tripId" value={tripId ?? ""} />
      ) : null}

      {state.status === "error" ? (
        <Alert variant="destructive">
          <AlertTitle>We could not save this trip</AlertTitle>
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <Section
        step="1"
        title="The basics"
        description="Give the group a clear name and a starting point."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="name">Trip name</Label>
            <Input
              id="name"
              name="name"
              required
              maxLength={160}
              defaultValue={values.name}
              placeholder="Summer in Portugal"
              aria-invalid={Boolean(state.errors?.name)}
            />
            <p className="text-xs text-muted-foreground">
              This is what organizers and travelers will see first.
            </p>
            <FieldError errors={state.errors} name="name" />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              rows={4}
              maxLength={2000}
              defaultValue={values.description}
              placeholder="What kind of trip are you planning?"
              aria-invalid={Boolean(state.errors?.description)}
            />
            <FieldError errors={state.errors} name="description" />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="startingLocation">Starting location</Label>
            <Input
              id="startingLocation"
              name="startingLocation"
              required
              maxLength={160}
              defaultValue={values.startingLocation}
              placeholder="London, UK"
              aria-invalid={Boolean(state.errors?.startingLocation)}
            />
            <FieldError errors={state.errors} name="startingLocation" />
          </div>
        </div>
      </Section>

      <Section
        step="2"
        title="Budget and dates"
        description="Set a realistic range and the window your group can travel."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="budgetMin">Minimum budget (per person)</Label>
            <Input
              id="budgetMin"
              name="budgetMin"
              type="number"
              min="0"
              max="100000000"
              step="0.01"
              required
              defaultValue={values.budgetMin}
              placeholder="600"
              aria-invalid={Boolean(state.errors?.budgetMin)}
            />
            <FieldError errors={state.errors} name="budgetMin" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="budgetMax">Maximum budget (per person)</Label>
            <Input
              id="budgetMax"
              name="budgetMax"
              type="number"
              min="0"
              max="100000000"
              step="0.01"
              required
              defaultValue={values.budgetMax}
              placeholder="1500"
              aria-invalid={Boolean(state.errors?.budgetMax)}
            />
            <FieldError errors={state.errors} name="budgetMax" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="startDate">Start date</Label>
            <Input
              id="startDate"
              name="startDate"
              type="date"
              required
              defaultValue={values.startDate}
              aria-invalid={Boolean(state.errors?.startDate)}
            />
            <FieldError errors={state.errors} name="startDate" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="endDate">End date</Label>
            <Input
              id="endDate"
              name="endDate"
              type="date"
              required
              defaultValue={values.endDate}
              aria-invalid={Boolean(state.errors?.endDate)}
            />
            <FieldError errors={state.errors} name="endDate" />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="participantLimit">Maximum participants</Label>
            <Input
              id="participantLimit"
              name="participantLimit"
              type="number"
              min="1"
              max="200"
              step="1"
              required
              defaultValue={values.participantLimit}
              aria-invalid={Boolean(state.errors?.participantLimit)}
            />
            <FieldError errors={state.errors} name="participantLimit" />
          </div>
        </div>
      </Section>

      <Section
        step="3"
        title="Destination preferences"
        description="Pick the kinds of places the group is open to exploring."
      >
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">
            Preferred destination categories
          </legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {TRIP_CATEGORIES.map((category) => {
              const id = `category-${category.toLowerCase().replace(/\s+/g, "-")}`;
              return (
                <div key={category}>
                  <input
                    id={id}
                    name="preferredDestinations"
                    type="checkbox"
                    value={category}
                    defaultChecked={values.preferredDestinations.includes(category)}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor={id}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground peer-checked:border-ocean/40 peer-checked:bg-ocean/10 peer-checked:text-ocean peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50"
                  >
                    <span className="size-1.5 rounded-full bg-current" />
                    {category}
                  </label>
                </div>
              );
            })}
          </div>
          <FieldError errors={state.errors} name="preferredDestinations" />
        </fieldset>
      </Section>

      <Section
        step="4"
        title="Additional requirements"
        description="Capture anything that should shape recommendations."
      >
        <div className="space-y-2">
          <Label htmlFor="additionalRequirements">
            Requirements and must-haves
          </Label>
          <Textarea
            id="additionalRequirements"
            name="additionalRequirements"
            rows={5}
            maxLength={2000}
            defaultValue={values.additionalRequirements}
            placeholder="Accessible transport, vegetarian-friendly food, no early flights..."
            aria-invalid={Boolean(state.errors?.additionalRequirements)}
          />
          <p className="text-xs text-muted-foreground">
            Optional. Keep it specific so recommendations reflect the whole group.
          </p>
          <FieldError errors={state.errors} name="additionalRequirements" />
        </div>
      </Section>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-muted-foreground">
          The trip starts as a draft. You can change its status after travelers
          join and preferences arrive.
        </p>
        <Button type="submit" disabled={pending} className="rounded-full">
          {pending ? (
            <>
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
              {mode === "create" ? "Creating trip..." : "Saving changes..."}
            </>
          ) : mode === "create" ? (
            "Create trip"
          ) : (
            "Save changes"
          )}
        </Button>
      </div>
    </form>
  );
}
