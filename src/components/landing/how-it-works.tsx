import Link from "next/link";
import { ArrowRight, Map, SlidersHorizontal, Trophy } from "lucide-react";

import { Container } from "@/components/shared/container";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const steps = [
  {
    icon: Map,
    step: "01",
    title: "Create the trip",
    description:
      "Set the vibe, budget, dates, and destination options. Invite your pack with one shareable link.",
    detail: "Takes about two minutes",
  },
  {
    icon: SlidersHorizontal,
    step: "02",
    title: "Collect preferences",
    description:
      "Everyone adds must-haves and deal-breakers privately, so no one has to argue with the loudest voice.",
    detail: "Private by default",
  },
  {
    icon: Trophy,
    step: "03",
    title: "Vote and go",
    description:
      "Ranked-choice voting surfaces the option with the broadest support. Lock it in and start packing.",
    detail: "A fair result, fast",
  },
] as const;

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="scroll-mt-24 py-20 sm:py-28"
    >
      <Container>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            eyebrow="How PackVote works"
            title={
              <span id="how-it-works-heading">
                From &ldquo;maybe somewhere warm?&rdquo; to booked.
              </span>
            }
            description="Three calm steps replace the endless back-and-forth. Everyone contributes, the group decides, and the plan moves forward."
          />
          <Button
            variant="outline"
            size="lg"
            className="shrink-0 rounded-full"
            render={<Link href="/dashboard" />}
          >
            Open the workspace
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        </div>

        <div className="relative mt-12 grid gap-4 lg:grid-cols-3">
          <div
            aria-hidden="true"
            className="absolute top-16 right-[16.6%] left-[16.6%] hidden border-t border-dashed border-border lg:block"
          />
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <Card
                key={step.step}
                className="relative bg-card transition-all duration-300 hover:border-ocean/40 hover:shadow-lg hover:shadow-navy/5"
              >
                <CardContent className="flex h-full flex-col">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-heading text-3xl font-extrabold text-border">
                      {step.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold tracking-tight">
                    {step.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                    {step.description}
                  </p>
                  <p className="mt-5 inline-flex w-fit items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
                    <span className="size-1.5 rounded-full bg-ocean" aria-hidden="true" />
                    {step.detail}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
