import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  Check,
  Lightbulb,
  Sparkles,
  Wallet,
} from "lucide-react";

import { Container } from "@/components/shared/container";
import { SectionHeading } from "@/components/shared/section-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const highlights = [
  {
    icon: Wallet,
    title: "Budget-aware",
    description: "Suggestions respect the range the group sets.",
  },
  {
    icon: Lightbulb,
    title: "Explainable",
    description: "Every pick comes with a plain-language reason.",
  },
  {
    icon: BrainCircuit,
    title: "Group-shaped",
    description: "Built from everyone's preferences, not one person's.",
  },
] as const;

const shortlist = [
  {
    destination: "Lisbon, Portugal",
    match: 94,
    reason: "Coastal, walkable, and comfortably inside budget",
    tone: "bg-ocean",
  },
  {
    destination: "Porto, Portugal",
    match: 89,
    reason: "Slower pace with river views and great food",
    tone: "bg-sunset",
  },
  {
    destination: "Seville, Spain",
    match: 85,
    reason: "Warm evenings and a strong mid-range food scene",
    tone: "bg-primary/70",
  },
] as const;

export function AiSection() {
  return (
    <section
      id="ai"
      aria-labelledby="ai-heading"
      className="scroll-mt-24 border-y border-border/70 bg-muted/40 py-20 sm:py-28"
    >
      <Container>
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHeading
              eyebrow="AI-powered recommendations"
              title={
                <span id="ai-heading">
                  A shortlist that understands the whole group.
                </span>
              }
              description="PackVote uses Google Gemini to turn everyone's preferences into a small set of destination ideas — each with a reason you can discuss, refine, or rule out."
            />

            <ul className="mt-8 grid gap-3 sm:grid-cols-3">
              {highlights.map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.title}
                    className="rounded-xl border border-border bg-card p-4"
                  >
                    <Icon className="size-4 text-ocean" aria-hidden="true" />
                    <p className="mt-3 text-sm font-semibold">{item.title}</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {item.description}
                    </p>
                  </li>
                );
              })}
            </ul>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button
                className="rounded-full"
                render={<Link href="/dashboard" />}
              >
                Try the planning workspace
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Button>
              <p className="text-xs leading-5 text-muted-foreground">
                AI suggests. Your group always makes the final call.
              </p>
            </div>
          </div>

          <Card className="relative overflow-hidden border-0 bg-navy text-navy-foreground shadow-2xl shadow-navy/20 ring-1 ring-white/10">
            <div
              aria-hidden="true"
              className="absolute -top-24 -right-16 size-64 rounded-full bg-ocean/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-grid-dark opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_80%)]"
            />
            <CardContent className="relative">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-ocean/15 text-ocean ring-1 ring-ocean/25">
                    <Sparkles className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Gemini shortlist</p>
                    <p className="text-xs text-white/55">Based on 8 preference cards</p>
                  </div>
                </div>
                <Badge className="border border-white/15 bg-white/10 text-[0.65rem] text-white backdrop-blur">
                  Example
                </Badge>
              </div>

              <div className="mt-6 space-y-3">
                {shortlist.map((item, index) => (
                  <div
                    key={item.destination}
                    className="rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[0.65rem] font-semibold text-white/80 ring-1 ring-white/10">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {item.destination}
                        </p>
                        <p className="truncate text-xs text-white/55">
                          {item.reason}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-bold tabular-nums text-white">
                        {item.match}%
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full ${item.tone}`}
                        style={{ width: `${item.match}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                <p className="text-xs leading-5 text-white/70">
                  Every suggestion is optional. The group can add its own ideas
                  before voting begins.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </Container>
    </section>
  );
}
