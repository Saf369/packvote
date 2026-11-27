import { Clock, MessagesSquare, Table2 } from "lucide-react";

import { Container } from "@/components/shared/container";
import { SectionHeading } from "@/components/shared/section-heading";
import { Card, CardContent } from "@/components/ui/card";

const problems = [
  {
    icon: MessagesSquare,
    title: "The chat becomes the plan",
    description:
      "Forty tabs, twelve opinions, and the same destination debate resurfacing at 11pm — with nothing actually decided.",
    stat: "400+ unread messages",
    tone: "bg-ocean/10 text-ocean ring-ocean/20",
  },
  {
    icon: Table2,
    title: "Spreadsheets aren't social",
    description:
      "Half the group never opens the doc. The other half edits over each other. Budgets and dates drift out of sync.",
    stat: "3 versions of the truth",
    tone: "bg-sunset/10 text-sunset ring-sunset/20",
  },
  {
    icon: Clock,
    title: "The trip stalls before it starts",
    description:
      "Excitement turns into decision fatigue. Weeks pass, prices rise, and the group settles for nothing at all.",
    stat: "0 bookings made",
    tone: "bg-secondary text-secondary-foreground ring-border",
  },
] as const;

export function ProblemSection() {
  return (
    <section
      id="problem"
      aria-labelledby="problem-heading"
      className="border-y border-border/70 bg-muted/40 py-20 sm:py-28"
    >
      <Container>
        <SectionHeading
          eyebrow="The group-chat problem"
          title={
            <span id="problem-heading">
              Planning together shouldn&apos;t feel like herding cats.
            </span>
          }
          description="Group travel breaks down in the gap between enthusiasm and decisions. PackVote closes that gap with structure everyone can see."
        />

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {problems.map((problem, index) => {
            const Icon = problem.icon;
            return (
              <Card
                key={problem.title}
                className="group relative bg-card transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-navy/5"
              >
                <CardContent className="flex h-full flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`flex size-11 items-center justify-center rounded-xl ring-1 ${problem.tone}`}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs text-muted-foreground/60">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold tracking-tight">
                    {problem.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                    {problem.description}
                  </p>
                  <p className="mt-5 border-t border-border pt-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {problem.stat}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="mt-10 flex flex-col items-start gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
            <span className="font-semibold text-foreground">
              PackVote replaces the noise with a shared shortlist.
            </span>{" "}
            One place for ideas, preferences, and a fair final vote.
          </p>
          <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-success/10 px-3 py-1.5 text-xs font-semibold text-success ring-1 ring-success/20">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            Less chat, more travel
          </span>
        </div>
      </Container>
    </section>
  );
}
