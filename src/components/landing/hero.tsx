import Link from "next/link";
import { ArrowRight, Check, Compass } from "lucide-react";

import { HeroVisual } from "@/components/landing/hero-visual";
import { Container } from "@/components/shared/container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const proofPoints = [
  "Free to try",
  "No credit card",
  "Works on any device",
] as const;

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 bg-grid opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent_78%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-44 -right-24 -z-10 size-[34rem] rounded-full bg-ocean/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-32 -z-10 size-[26rem] rounded-full bg-sunset/10 blur-3xl"
      />

      <Container className="grid items-center gap-16 py-14 sm:py-20 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12 lg:py-24 xl:gap-20">
        <div className="max-w-2xl">
          <Badge
            variant="outline"
            className="gap-1.5 rounded-full border-ocean/25 bg-ocean/10 px-3 py-1 text-xs font-medium text-foreground"
          >
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-sunset opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-sunset" />
            </span>
            AI-powered group travel planning
          </Badge>

          <h1 className="mt-6 text-[2.65rem] leading-[1.04] font-extrabold tracking-[-0.045em] sm:text-6xl lg:text-[4.15rem]">
            Group Trips,
            <br />
            <span className="text-gradient-ocean">Finally Decided</span>
            <br />
            Together.
          </h1>

          <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            PackVote turns scattered destination ideas, budgets, and dates into
            one ranked shortlist your whole group can get behind — in minutes,
            not 400 messages.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              size="xl"
              className="rounded-full shadow-lg shadow-primary/15"
              render={<Link href="/signup" />}
            >
              Create your trip
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Button>
            <Button
              size="xl"
              variant="outline"
              className="rounded-full"
              render={<Link href="/#how-it-works" />}
            >
              <Compass data-icon="inline-start" aria-hidden="true" />
              Explore how it works
            </Button>
          </div>

          <ul className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
            {proofPoints.map((point) => (
              <li
                key={point}
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              >
                <span className="flex size-4 items-center justify-center rounded-full bg-success/15 text-success">
                  <Check className="size-3" aria-hidden="true" />
                </span>
                {point}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex items-center gap-3 border-t border-border/70 pt-6">
            <div className="flex -space-x-2" aria-hidden="true">
              {["MA", "JL", "PS", "DK"].map((initials, index) => (
                <span
                  key={initials}
                  className={`flex size-8 items-center justify-center rounded-full border-2 border-background text-[0.6rem] font-bold ${
                    index === 0
                      ? "bg-ocean text-ocean-foreground"
                      : index === 1
                        ? "bg-sunset text-sunset-foreground"
                        : index === 2
                          ? "bg-success text-white"
                          : "bg-primary text-primary-foreground"
                  }`}
                >
                  {initials}
                </span>
              ))}
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              Built for friend groups, families, and teams
              <br className="hidden sm:block" />
              who&apos;d rather be packing than polling.
            </p>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-lg pb-10 lg:pb-0">
          <HeroVisual />
        </div>
      </Container>
    </section>
  );
}
