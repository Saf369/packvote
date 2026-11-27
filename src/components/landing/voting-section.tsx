import Link from "next/link";
import { ArrowRight, Check, ListOrdered, Sparkles, Trophy, Users } from "lucide-react";

import { Container } from "@/components/shared/container";
import { SampleBallotDialog } from "@/components/shared/sample-ballot-dialog";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";

const ballot = [
  {
    rank: 1,
    destination: "Lisbon, Portugal",
    note: "Top pick",
    tone: "border-ocean/40 bg-ocean/10",
    badge: "bg-ocean text-ocean-foreground",
  },
  {
    rank: 2,
    destination: "Porto, Portugal",
    note: "Second choice",
    tone: "border-sunset/40 bg-sunset/10",
    badge: "bg-sunset text-sunset-foreground",
  },
  {
    rank: 3,
    destination: "Seville, Spain",
    note: "Third choice",
    tone: "border-white/15 bg-white/5",
    badge: "bg-white/15 text-white",
  },
] as const;

const points = [
  "Rank destinations in the order you actually prefer.",
  "Results update round by round, so no vote is wasted.",
  "The winner has broad support, not just the loudest backer.",
] as const;

export function VotingSection() {
  return (
    <section
      id="voting"
      aria-labelledby="voting-heading"
      className="relative scroll-mt-24 overflow-hidden bg-navy py-20 text-navy-foreground sm:py-28"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-grid-dark opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
      />
      <div
        aria-hidden="true"
        className="absolute -top-32 right-0 size-[28rem] rounded-full bg-ocean/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-40 left-0 size-[24rem] rounded-full bg-sunset/10 blur-3xl"
      />

      <Container className="relative">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHeading
              eyebrow="Ranked-choice voting"
              title={
                <span id="voting-heading">
                  The fairest way to pick a destination.
                </span>
              }
              description="First-past-the-post rewards the loudest opinion. Ranked-choice voting finds the destination with the widest support — even when every first choice is different."
              className="[&_h2]:text-white [&>p:last-child]:text-white/65"
            />

            <ul className="mt-7 space-y-3">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-success">
                    <Check className="size-3" aria-hidden="true" />
                  </span>
                  <span className="text-white/70">{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <SampleBallotDialog triggerClassName="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white" />
              <Button
                variant="ghost"
                className="rounded-full text-white hover:bg-white/10 hover:text-white"
                render={<Link href="/signup" />}
              >
                Start planning
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Button>
            </div>

            <div className="mt-8 flex items-center gap-2 text-xs text-white/50">
              <ListOrdered className="size-4" aria-hidden="true" />
              Transparent rounds. Auditable results.
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div
              aria-hidden="true"
              className="absolute -inset-6 rounded-[2rem] bg-ocean/10 blur-2xl"
            />
            <div className="relative rounded-2xl border border-white/10 bg-white/[0.06] p-4 shadow-2xl backdrop-blur-md sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">Your ballot</p>
                  <p className="text-xs text-white/50">Drag to rank your picks</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[0.65rem] font-semibold text-white/80 ring-1 ring-white/10">
                  <Sparkles className="size-3" aria-hidden="true" />
                  Example
                </span>
              </div>

              <ol className="mt-4 space-y-2">
                {ballot.map((item) => (
                  <li
                    key={item.rank}
                    className={`flex items-center gap-3 rounded-xl border p-3 ${item.tone}`}
                  >
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${item.badge}`}
                    >
                      {item.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">
                        {item.destination}
                      </p>
                      <p className="text-[0.7rem] text-white/50">{item.note}</p>
                    </div>
                    <span className="text-[0.65rem] text-white/40"># {item.rank}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-white/70">
                    <Users className="size-3.5" aria-hidden="true" />
                    8 of 8 ballots in
                  </span>
                  <span className="font-semibold text-white">Round 2</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-full rounded-full bg-success" />
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-white/10 p-3 ring-1 ring-white/10">
                <Trophy className="size-4 shrink-0 text-sunset" aria-hidden="true" />
                <p className="text-xs text-white/75">
                  <span className="font-semibold text-white">Lisbon wins</span> with
                  62% after transfers.
                </p>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
