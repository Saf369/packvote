import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowLeft,
  Check,
  Info,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from "lucide-react";

import { InviteTokenForm } from "@/components/participant/invite-token-form";
import { JoinTripForm } from "@/components/participant/join-trip-form";
import { Container } from "@/components/shared/container";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Join a trip",
  description:
    "Open your PackVote participant page with the trip code from your organizer.",
};

type JoinSearchParams = Promise<{ token?: string | string[] }>;

async function JoinInviteCard({
  searchParams,
}: {
  searchParams: JoinSearchParams;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : undefined;

  return (
    <Card className="mt-8 max-w-md bg-card shadow-lg shadow-navy/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Ticket className="size-4 text-ocean" aria-hidden="true" />
          Join a live trip
        </CardTitle>
        <CardDescription>
          Paste the token from your invitation link. It is verified on
          the server and stored as a SHA-256 hash.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <InviteTokenForm initialToken={token} />
      </CardContent>
    </Card>
  );
}

function JoinInviteFallback() {
  return (
    <Card className="mt-8 max-w-md bg-card shadow-lg shadow-navy/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Ticket className="size-4 text-ocean" aria-hidden="true" />
          Join a live trip
        </CardTitle>
        <CardDescription>Preparing your invitation link…</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">Loading invitation…</p>
      </CardContent>
    </Card>
  );
}

const steps = [
  {
    icon: Ticket,
    title: "Enter the code",
    description: "Use the code or link your organizer shared with the group.",
  },
  {
    icon: Users,
    title: "Add your preferences",
    description: "Share your budget, dates, and must-haves privately.",
  },
  {
    icon: Sparkles,
    title: "Vote and see the plan",
    description: "Rank the shortlist and follow the results as they come in.",
  },
] as const;

export default function JoinPage({
  searchParams,
}: {
  searchParams: JoinSearchParams;
}) {
  return (
    <section className="relative overflow-hidden py-16 sm:py-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-25 [mask-image:linear-gradient(to_bottom,black,transparent_80%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-0 -z-10 size-96 rounded-full bg-sunset/10 blur-3xl"
      />

      <Container>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to PackVote
        </Link>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <Badge variant="outline" className="gap-1.5 rounded-full">
              <Ticket className="size-3" aria-hidden="true" />
              Participant access
            </Badge>
            <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
              Your group is planning. Come join the shortlist.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
              Use your organizer&apos;s invitation token for secure access to a
              live trip, or explore the participant layout with a preview code.
            </p>

            <Suspense fallback={<JoinInviteFallback />}>
              <JoinInviteCard searchParams={searchParams} />
            </Suspense>

            <Card className="mt-4 max-w-md bg-card">
              <CardHeader>
                <CardTitle>Preview the participant view</CardTitle>
                <CardDescription>
                  No account or invitation needed — any valid code opens the
                  layout preview.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <JoinTripForm />
              </CardContent>
            </Card>

            <div className="mt-5 flex items-start gap-2.5 text-xs text-muted-foreground">
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-success"
                aria-hidden="true"
              />
              <p className="max-w-md leading-5">
                Live participant access is scoped to one trip by server-side
                authorization. Your token never grants access to another group.
              </p>
            </div>
          </div>

          <Card className="bg-card">
            <CardHeader>
              <CardTitle>What happens after you join</CardTitle>
              <CardDescription>
                A calm, three-step participant experience.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="space-y-5">
                {steps.map((step, index) => {
                  const Icon = step.icon;
                  return (
                    <li key={step.title} className="flex gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground ring-1 ring-border">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">
                          {index + 1}. {step.title}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {step.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-6 rounded-xl bg-muted/60 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold">
                  <Info className="size-3.5 text-ocean" aria-hidden="true" />
                  Preview note
                </p>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                  Any valid code opens the participant shell. No real trips are
                  stored yet.
                </p>
              </div>

              <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
                <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
                Organizer?{" "}
                <Link
                  href="/dashboard"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Open the planning workspace
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </Container>
    </section>
  );
}
