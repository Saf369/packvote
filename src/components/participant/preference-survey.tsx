"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Info,
  Loader2,
  Lock,
  Save,
} from "lucide-react";

import { savePreferencesAction } from "@/app/actions/preferences";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTripRoom } from "@/hooks/use-trip-room";
import {
  initialPreferenceState,
  type PreferenceFormValues,
  type PreferenceRecord,
  type PreferenceState,
} from "@/lib/preferences/types";
import {
  ACCOMMODATION_OPTIONS,
  DESTINATION_OPTIONS,
  FOOD_OPTIONS,
  INTEREST_OPTIONS,
  TRANSPORTATION_OPTIONS,
} from "@/lib/preferences/validation.mjs";

const steps = [
  {
    title: "About you",
    description: "Your name, budget, and the dates you can travel.",
  },
  {
    title: "Where and what",
    description: "The places and activities you are most excited about.",
  },
  {
    title: "Comfort and logistics",
    description: "How you like to stay, eat, and get around.",
  },
  {
    title: "Make it work",
    description: "Anything the group should know before planning.",
  },
  {
    title: "Review and submit",
    description: "Check your answers before sharing them with the organizer.",
  },
] as const;

type ListField =
  | "preferredDestinations"
  | "interests"
  | "accommodationPreferences"
  | "foodPreferences"
  | "transportationPreferences";

function toFormValues(
  preference: PreferenceRecord | null,
  participantName: string,
): PreferenceFormValues {
  return {
    name: participantName,
    budget: preference && preference.budget > 0 ? String(preference.budget) : "",
    availableFrom: preference?.availableFrom ?? "",
    availableTo: preference?.availableTo ?? "",
    preferredDestinations: preference?.preferredDestinations ?? [],
    interests: preference?.interests ?? [],
    accommodationPreferences: preference?.accommodationPreferences ?? [],
    foodPreferences: preference?.foodPreferences ?? [],
    transportationPreferences: preference?.transportationPreferences ?? [],
    specialRequirements: preference?.specialRequirements ?? "",
    additionalComments: preference?.additionalComments ?? "",
  };
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function CheckboxGroup({
  name,
  label,
  options,
  selected,
  onToggle,
  error,
}: {
  name: ListField;
  label: string;
  options: readonly string[];
  selected: string[];
  onToggle: (field: ListField, option: string) => void;
  error?: string;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const id = `${name}-${slug(option)}`;
          const checked = selected.includes(option);
          return (
            <div key={option}>
              <input
                id={id}
                name={name}
                type="checkbox"
                value={option}
                checked={checked}
                onChange={() => onToggle(name, option)}
                className="peer sr-only"
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? `${name}-error` : undefined}
              />
              <label
                htmlFor={id}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground peer-checked:border-ocean/40 peer-checked:bg-ocean/10 peer-checked:text-ocean peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50"
              >
                <span className="flex size-4 items-center justify-center rounded border border-current/40">
                  {checked ? <Check className="size-3" aria-hidden="true" /> : null}
                </span>
                {option}
              </label>
            </div>
          );
        })}
      </div>
      {error ? (
        <p id={`${name}-error`} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 border-b border-border/60 py-3 last:border-0 sm:flex-row sm:justify-between">
      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </span>
      <span className="text-sm">{value || "Not provided"}</span>
    </div>
  );
}

export function PreferenceSurvey({
  tripId,
  tripName,
  participantName,
  closedAt,
  initialPreference,
}: {
  tripId: string;
  tripName: string;
  participantName: string;
  closedAt: string | null;
  initialPreference: PreferenceRecord | null;
}) {
  const [values, setValues] = useState<PreferenceFormValues>(() =>
    toFormValues(initialPreference, participantName),
  );
  const [step, setStep] = useState(0);
  const [editing, setEditing] = useState(initialPreference?.status !== "submitted");
  const [liveClosed, setLiveClosed] = useState(false);

  const action = async (
    previous: PreferenceState,
    formData: FormData,
  ): Promise<PreferenceState> => {
    const result = await savePreferencesAction(previous, formData);
    if (result.status === "success") {
      if (result.values) setValues({ ...result.values });
      if (result.nextStep !== undefined) setStep(result.nextStep);
      if (result.submitted) setEditing(false);
    }
    return result;
  };

  const [state, formAction, pending] = useActionState(action, initialPreferenceState);
  useTripRoom(tripId, (event) => {
    if (event.type === "preferences_closed") setLiveClosed(true);
    if (event.type === "preferences_reopened") setLiveClosed(false);
  });

  const isClosed = closedAt ? true : liveClosed;
  const hasSubmitted =
    Boolean(state.submitted) || initialPreference?.status === "submitted";
  const showConfirmation = hasSubmitted && !editing;
  const errors = state.errors ?? {};

  function update(key: keyof PreferenceFormValues, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function toggle(field: ListField, option: string) {
    setValues((current) => {
      const selected = current[field];
      return {
        ...current,
        [field]: selected.includes(option)
          ? selected.filter((item) => item !== option)
          : [...selected, option],
      };
    });
  }

  function submit(intent: "draft" | "submit", nextStep?: number) {
    if (pending || isClosed) return;
    const formData = new FormData();
    formData.set("tripId", tripId);
    formData.set("intent", intent);
    if (nextStep !== undefined) formData.set("advanceTo", String(nextStep));

    for (const [key, value] of Object.entries(values)) {
      if (Array.isArray(value)) {
        for (const item of value) formData.append(key, item);
      } else {
        formData.set(key, String(value ?? ""));
      }
    }

    startTransition(() => formAction(formData));
  }

  const confirmation = (
    <Card className="border-success/30 bg-success/5">
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-success/15 text-success">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <div>
            <CardTitle>
              {isClosed ? "Your preferences are locked" : "Preferences submitted"}
            </CardTitle>
            <CardDescription>
              {state.submittedAt
                ? `Submitted ${new Date(state.submittedAt).toLocaleString()}`
                : initialPreference?.submittedAt
                  ? `Submitted ${new Date(initialPreference.submittedAt).toLocaleString()}`
                  : "Your answers are saved for the organizer."}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {!isClosed ? (
          <Button
            variant="outline"
            className="rounded-full"
            onClick={() => {
              setEditing(true);
              setStep(0);
            }}
          >
            Edit answers
          </Button>
        ) : null}
        <Button
          variant="ghost"
          className="rounded-full"
          render={<Link href={`/trip/${encodeURIComponent(tripId)}`} />}
        >
          Back to trip
        </Button>
      </CardContent>
    </Card>
  );

  if (isClosed && !hasSubmitted) {
    return (
      <Alert variant="destructive">
        <Lock aria-hidden="true" />
        <AlertTitle>Preference collection is closed</AlertTitle>
        <AlertDescription>
          The organizer has closed submissions for this trip. Contact them if you
          need to change an answer.
        </AlertDescription>
      </Alert>
    );
  }

  if (isClosed || showConfirmation) return confirmation;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Badge variant="secondary" className="text-[0.65rem]">
            Step {step + 1} of {steps.length}
          </Badge>
          <span className="text-xs text-muted-foreground">{steps[step].title}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-ocean transition-all"
            style={{ width: `${((step + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>

      {state.message ? (
        <Alert
          variant={state.status === "error" ? "destructive" : "default"}
          className={
            state.status === "success"
              ? "border-success/30 bg-success/10 text-success"
              : undefined
          }
        >
          <Info aria-hidden="true" />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="border-b border-border pb-4">
          <CardTitle>{steps[step].title}</CardTitle>
          <CardDescription>{steps[step].description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          {step === 0 ? (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field
                  id="preference-name"
                  label="Your name"
                  hint="This is how your organizer and fellow travelers will see you."
                  error={errors.name?.[0]}
                >
                  <Input
                    id="preference-name"
                    value={values.name}
                    onChange={(event) => update("name", event.target.value)}
                    maxLength={120}
                    placeholder="Alex Rivera"
                    autoComplete="name"
                    disabled={pending}
                    aria-invalid={Boolean(errors.name) || undefined}
                  />
                </Field>
              </div>
              <Field
                id="preference-budget"
                label="Budget per person"
                hint="A maximum estimate in your local currency."
                error={errors.budget?.[0]}
              >
                <Input
                  id="preference-budget"
                  type="number"
                  min="0"
                  max="100000000"
                  step="0.01"
                  value={values.budget}
                  onChange={(event) => update("budget", event.target.value)}
                  placeholder="1200"
                  disabled={pending}
                  aria-invalid={Boolean(errors.budget) || undefined}
                />
              </Field>
              <Field
                id="preference-from"
                label="Available from"
                error={errors.availableFrom?.[0]}
              >
                <Input
                  id="preference-from"
                  type="date"
                  value={values.availableFrom}
                  onChange={(event) => update("availableFrom", event.target.value)}
                  disabled={pending}
                  aria-invalid={Boolean(errors.availableFrom) || undefined}
                />
              </Field>
              <Field
                id="preference-to"
                label="Available until"
                error={errors.availableTo?.[0]}
              >
                <Input
                  id="preference-to"
                  type="date"
                  value={values.availableTo}
                  onChange={(event) => update("availableTo", event.target.value)}
                  disabled={pending}
                  aria-invalid={Boolean(errors.availableTo) || undefined}
                />
              </Field>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-6">
              <CheckboxGroup
                name="preferredDestinations"
                label="Preferred destinations or regions"
                options={DESTINATION_OPTIONS}
                selected={values.preferredDestinations}
                onToggle={toggle}
                error={errors.preferredDestinations?.[0]}
              />
              <CheckboxGroup
                name="interests"
                label="Travel interests and activities"
                options={INTEREST_OPTIONS}
                selected={values.interests}
                onToggle={toggle}
                error={errors.interests?.[0]}
              />
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-6">
              <CheckboxGroup
                name="accommodationPreferences"
                label="Accommodation preferences"
                options={ACCOMMODATION_OPTIONS}
                selected={values.accommodationPreferences}
                onToggle={toggle}
                error={errors.accommodationPreferences?.[0]}
              />
              <CheckboxGroup
                name="foodPreferences"
                label="Food preferences"
                options={FOOD_OPTIONS}
                selected={values.foodPreferences}
                onToggle={toggle}
                error={errors.foodPreferences?.[0]}
              />
              <CheckboxGroup
                name="transportationPreferences"
                label="Transportation preferences"
                options={TRANSPORTATION_OPTIONS}
                selected={values.transportationPreferences}
                onToggle={toggle}
                error={errors.transportationPreferences?.[0]}
              />
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-5">
              <Field
                id="special-requirements"
                label="Special requirements"
                hint="Accessibility, dietary needs, or anything that affects your comfort."
                error={errors.specialRequirements?.[0]}
              >
                <Textarea
                  id="special-requirements"
                  rows={4}
                  maxLength={2000}
                  value={values.specialRequirements}
                  onChange={(event) => update("specialRequirements", event.target.value)}
                  placeholder="Step-free access, quiet room, specific dietary needs..."
                  disabled={pending}
                  aria-invalid={Boolean(errors.specialRequirements) || undefined}
                />
              </Field>
              <Field
                id="additional-comments"
                label="Additional comments"
                hint="Optional. Share anything else that would help the group plan."
                error={errors.additionalComments?.[0]}
              >
                <Textarea
                  id="additional-comments"
                  rows={4}
                  maxLength={2000}
                  value={values.additionalComments}
                  onChange={(event) => update("additionalComments", event.target.value)}
                  placeholder="I would love a flexible itinerary..."
                  disabled={pending}
                  aria-invalid={Boolean(errors.additionalComments) || undefined}
                />
              </Field>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="divide-y divide-border/60">
              <Summary label="Name" value={values.name} />
              <Summary
                label="Budget per person"
                value={values.budget ? `${values.budget}` : ""}
              />
              <Summary
                label="Availability"
                value={
                  values.availableFrom || values.availableTo
                    ? `${values.availableFrom || "…"} → ${values.availableTo || "…"}`
                    : ""
                }
              />
              <Summary
                label="Destinations"
                value={values.preferredDestinations.join(", ")}
              />
              <Summary label="Interests" value={values.interests.join(", ")} />
              <Summary
                label="Accommodation"
                value={values.accommodationPreferences.join(", ")}
              />
              <Summary label="Food" value={values.foodPreferences.join(", ")} />
              <Summary
                label="Transportation"
                value={values.transportationPreferences.join(", ")}
              />
              <Summary
                label="Special requirements"
                value={values.specialRequirements}
              />
              <Summary label="Additional comments" value={values.additionalComments} />
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {step > 0 ? (
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={pending}
              onClick={() => setStep((current) => current - 1)}
            >
              <ArrowLeft data-icon="inline-start" aria-hidden="true" />
              Back
            </Button>
          ) : null}
          {hasSubmitted ? (
            <Button
              type="button"
              variant="ghost"
              className="rounded-full"
              disabled={pending}
              onClick={() => {
                setEditing(false);
                setStep(0);
              }}
            >
              Cancel edit
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              className="rounded-full"
              disabled={pending}
              onClick={() => submit("draft")}
            >
              <Save data-icon="inline-start" aria-hidden="true" />
              Save draft
            </Button>
          )}
        </div>

        {step < steps.length - 1 ? (
          <Button
            type="button"
            className="rounded-full"
            disabled={pending}
            onClick={() => {
              if (hasSubmitted) setStep((current) => current + 1);
              else submit("draft", step + 1);
            }}
          >
            {pending && !hasSubmitted ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            )}
            {hasSubmitted ? "Continue" : "Save and continue"}
          </Button>
        ) : (
          <Button
            type="button"
            className="rounded-full"
            disabled={pending}
            onClick={() => submit("submit")}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
            )}
            {hasSubmitted ? "Update preferences" : "Submit preferences"}
          </Button>
        )}
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        Survey for <span className="font-medium text-foreground">{tripName}</span>.
        Your answers stay private to you and the organizer until the group plan is published.
      </p>
    </div>
  );
}
