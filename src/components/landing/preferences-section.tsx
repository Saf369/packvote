import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  EyeOff,
  Quote,
  SlidersHorizontal,
  Sparkles,
  Wallet,
} from "lucide-react";

import { Container } from "@/components/shared/container";
import { SectionHeading } from "@/components/shared/section-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const preferenceGroups = [
  {
    icon: Wallet,
    label: "Budget",
    values: ["$900 – $1,300", "Mid-range stays"],
    tone: "bg-ocean/10 text-ocean ring-ocean/20",
  },
  {
    icon: CalendarDays,
    label: "Dates",
    values: ["Late June", "5–7 days", "Weekend friendly"],
    tone: "bg-sunset/10 text-sunset ring-sunset/20",
  },
  {
    icon: SlidersHorizontal,
    label: "Vibe",
    values: ["Coast", "Food-first", "Walkable"],
    tone: "bg-secondary text-secondary-foreground ring-border",
  },
] as const;

const voices = [
  { name: "Maya", note: "Window seat, please", initials: "MA", tone: "bg-ocean text-ocean-foreground" },
  { name: "Jon", note: "No 5am starts", initials: "JL", tone: "bg-sunset text-sunset-foreground" },
  { name: "Priya", note: "Vegetarian-friendly", initials: "PS", tone: "bg-success text-white" },
] as const;

export function PreferencesSection() {
  return (
    <section
      id="preferences"
      aria-labelledby="preferences-heading"
      className="scroll-mt-24 py-20 sm:py-28"
    >
      <Container>
        <div className="grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
          <Card className="order-2 overflow-hidden bg-card shadow-xl shadow-navy/5 lg:order-1">
            <CardContent>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Trip preferences</p>
                  <p className="text-xs text-muted-foreground">
                    Everyone answers privately
                  </p>
                </div>
                <Badge variant="secondary" className="gap-1">
                  <EyeOff className="size-3" aria-hidden="true" />
                  Private
                </Badge>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-muted/50 p-3">
                <div className="flex -space-x-2" aria-hidden="true">
                  {voices.map((voice) => (
                    <span
                      key={voice.initials}
                      className={`flex size-8 items-center justify-center rounded-full border-2 border-card text-[0.6rem] font-bold ${voice.tone}`}
                    >
                      {voice.initials}
                    </span>
                  ))}
                  <span className="flex size-8 items-center justify-center rounded-full border-2 border-card bg-muted text-[0.6rem] font-semibold text-muted-foreground">
                    +5
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">8 travelers</span>{" "}
                  · 6 responses in
                </p>
              </div>

              <div className="mt-4 space-y-3">
                {preferenceGroups.map((group) => {
                  const Icon = group.icon;
                  return (
                    <div
                      key={group.label}
                      className="rounded-xl border border-border p-3.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex size-7 items-center justify-center rounded-lg ring-1 ${group.tone}`}
                        >
                          <Icon className="size-3.5" aria-hidden="true" />
                        </span>
                        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                          {group.label}
                        </p>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {group.values.map((value) => (
                          <span
                            key={value}
                            className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-foreground"
                          >
                            {value}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-secondary/70 p-3">
                <EyeOff className="mt-0.5 size-4 shrink-0 text-secondary-foreground" aria-hidden="true" />
                <p className="text-xs leading-5 text-secondary-foreground">
                  Individual answers stay private. The group only sees the
                  combined picture.
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="order-1 lg:order-2">
            <SectionHeading
              eyebrow="Group preference collection"
              title={
                <span id="preferences-heading">
                  Everyone gets a say — without the group-chat pressure.
                </span>
              }
              description="No one has to be the first to speak up or the one who caves. Each traveler shares their must-haves, deal-breakers, and budget in a private preference card."
            />

            <ul className="mt-7 space-y-3">
              {[
                "Private answers reduce anchoring and people-pleasing.",
                "Structured fields capture what actually matters.",
                "The group sees a clear, combined preference profile.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
                    <Check className="size-3" aria-hidden="true" />
                  </span>
                  <span className="text-muted-foreground">{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-7 flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
              <Quote className="mt-0.5 size-4 shrink-0 text-sunset" aria-hidden="true" />
              <p className="text-sm leading-6 text-muted-foreground">
                <span className="font-medium text-foreground">
                  &ldquo;I finally know what everyone actually wants — not just
                  what the fastest typist wants.&rdquo;
                </span>
                <br />
                <span className="text-xs">The feeling PackVote is built for.</span>
              </p>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button
                className="rounded-full"
                render={<Link href="/signup" />}
              >
                Start a preference round
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Button>
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Sparkles className="size-3.5 text-ocean" aria-hidden="true" />
                No awkward group votes required
              </span>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
