import {
  Link2,
  ListOrdered,
  LockKeyhole,
  Smartphone,
  Sparkles,
  Wallet,
} from "lucide-react";

import { Container } from "@/components/shared/container";
import { SectionHeading } from "@/components/shared/section-heading";
import { Card, CardContent } from "@/components/ui/card";

const features = [
  {
    icon: Link2,
    title: "One shareable trip link",
    description:
      "Send one link and bring every traveler into the same planning space. No accounts to hunt down.",
    tone: "bg-ocean/10 text-ocean ring-ocean/20",
  },
  {
    icon: LockKeyhole,
    title: "Private preference cards",
    description:
      "Collect must-haves, deal-breakers, and budgets without putting anyone on the spot in the group chat.",
    tone: "bg-sunset/10 text-sunset ring-sunset/20",
  },
  {
    icon: ListOrdered,
    title: "Ranked-choice ballots",
    description:
      "Let travelers rank their real preferences and run fair, transparent rounds until a winner emerges.",
    tone: "bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15",
  },
  {
    icon: Sparkles,
    title: "AI destination shortlist",
    description:
      "Gemini turns the group's combined preferences into a focused set of ideas with clear reasons.",
    tone: "bg-success/10 text-success ring-success/20",
  },
  {
    icon: Wallet,
    title: "Budget guardrails",
    description:
      "Keep suggestions inside the range the group agrees on, before anyone falls for an expensive option.",
    tone: "bg-secondary text-secondary-foreground ring-border",
  },
  {
    icon: Smartphone,
    title: "Great on every device",
    description:
      "Plan on the couch, vote from the train, and check results from the airport. The interface adapts.",
    tone: "bg-ocean/10 text-ocean ring-ocean/20",
  },
] as const;

export function FeaturesSection() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="scroll-mt-24 py-20 sm:py-28"
    >
      <Container>
        <SectionHeading
          align="center"
          eyebrow="Everything in one calm place"
          title={
            <span id="features-heading">
              Built for the way groups actually decide.
            </span>
          }
          description="Not another chat thread. Not another spreadsheet. A focused set of tools that move a group from ideas to a booked trip."
        />

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card
                key={feature.title}
                className="group h-full bg-card transition-all duration-300 hover:-translate-y-1 hover:border-ocean/40 hover:shadow-lg hover:shadow-navy/5"
              >
                <CardContent className="flex h-full flex-col">
                  <span
                    className={`flex size-11 items-center justify-center rounded-xl ring-1 ${feature.tone}`}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-base font-semibold tracking-tight">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {feature.description}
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
