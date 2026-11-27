import Link from "next/link";
import { ArrowRight, Check, EyeOff, SlidersHorizontal } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function generateStaticParams() {
  return [{ tripId: "preview" }];
}

const include = [
  "Private budget, date, and vibe cards",
  "Must-haves and deal-breakers",
  "Combined group preference profile",
  "Clear readiness before voting opens",
] as const;

export default function TripPreferencesPage() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <EmptyState
        icon={SlidersHorizontal}
        title="Preference collection is not connected yet"
        description="This tab is ready for private preference cards. Once travelers can join a real trip, their answers will roll up into a combined profile here — without exposing individual responses."
        action={
          <Button
            className="rounded-full"
            render={<Link href="/trip/preview" />}
          >
            Preview the participant form
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        }
        secondaryAction={
          <Button
            variant="outline"
            className="rounded-full"
            render={<Link href="/#preferences" />}
          >
            How preferences work
          </Button>
        }
        className="min-h-[340px] bg-card"
      />

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>This tab will include</CardTitle>
            <CardDescription>
              Designed for honest, low-pressure input.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {include.map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs leading-5">
                  <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
                    <Check className="size-2.5" aria-hidden="true" />
                  </span>
                  <span className="text-muted-foreground">{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-start gap-2 rounded-lg bg-secondary/60 p-3">
              <EyeOff className="mt-0.5 size-3.5 shrink-0 text-secondary-foreground" aria-hidden="true" />
              <p className="text-xs leading-5 text-secondary-foreground">
                Individual responses stay private. Organizers see the combined
                picture only.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
