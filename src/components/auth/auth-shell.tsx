import type { ReactNode } from "react";
import { ArrowLeft, Check, Info, Sparkles, Vote } from "lucide-react";
import Link from "next/link";

import { Container } from "@/components/shared/container";
import { Logo } from "@/components/shared/logo";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
};

const benefits = [
  "One calm workspace for every trip decision",
  "Private preferences before the shortlist",
  "Ranked-choice voting your whole group can follow",
];

export function AuthSetupNotice() {
  return (
    <Alert className="border-amber-500/30 bg-amber-500/10">
      <Info aria-hidden="true" />
      <AlertTitle>Setup required</AlertTitle>
      <AlertDescription>
        Copy <code>.env.example</code> to <code>.env.local</code> and add your
        Supabase URL and anon key before using this form.
      </AlertDescription>
    </Alert>
  );
}

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
}: AuthShellProps) {
  return (
    <section className="relative overflow-hidden py-10 sm:py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-20 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-24 -z-10 size-[30rem] rounded-full bg-ocean/15 blur-3xl"
      />

      <Container className="max-w-6xl">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to PackVote
        </Link>

        <div className="mt-8 grid overflow-hidden rounded-3xl border border-border bg-card shadow-2xl shadow-navy/10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="px-6 py-8 sm:px-10 sm:py-12">
            <div className="flex items-center justify-between gap-4">
              <Logo />
              <Badge variant="outline" className="rounded-full">
                {eyebrow}
              </Badge>
            </div>

            <div className="mx-auto mt-10 w-full max-w-md">
              <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
                {title}
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {description}
              </p>
              <div className="mt-8">{children}</div>
            </div>
          </div>

          <div className="relative hidden overflow-hidden border-l border-border bg-primary p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -bottom-24 size-80 rounded-full bg-white/10 blur-3xl"
            />
            <Sparkles className="size-8 text-white/80" aria-hidden="true" />

            <div className="relative">
              <p className="font-heading text-3xl leading-tight font-semibold text-balance">
                Less group-chat chaos. More trips that actually happen.
              </p>
              <ul className="mt-8 space-y-4">
                {benefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-3 text-sm">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-white/15">
                      <Check className="size-3" aria-hidden="true" />
                    </span>
                    <span className="text-white/85">{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative flex items-center gap-3 rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
              <span className="flex size-10 items-center justify-center rounded-xl bg-white/15">
                <Vote className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold">Built for real groups</p>
                <p className="text-xs text-white/70">
                  Secure accounts, private responses, clear results.
                </p>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
