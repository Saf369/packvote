import Link from "next/link";
import { ArrowRight, Check, Plane, Ticket } from "lucide-react";

import { Container } from "@/components/shared/container";
import { Button } from "@/components/ui/button";

const notes = ["No spreadsheets", "No group-chat archaeology", "No awkward lobbying"] as const;

export function FinalCta() {
  return (
    <section className="pb-20 sm:pb-28">
      <Container>
        <div className="relative overflow-hidden rounded-3xl bg-navy px-6 py-14 text-navy-foreground shadow-2xl shadow-navy/20 sm:px-10 sm:py-16 lg:px-14">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-grid-dark opacity-35 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
          />
          <div
            aria-hidden="true"
            className="absolute -top-24 right-0 size-80 rounded-full bg-ocean/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-32 left-10 size-72 rounded-full bg-sunset/15 blur-3xl"
          />

          <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_auto]">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.18em] text-ocean uppercase">
                Ready when your group is
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-tight">
                Ready to end the group-chat debate?
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/65 sm:text-base">
                Bring the whole pack into one calm planning space. Collect what
                matters, see the shortlist, and finally book the trip.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Button
                  size="xl"
                  className="rounded-full bg-white text-navy shadow-lg hover:bg-white/90"
                  render={<Link href="/signup" />}
                >
                  Create your trip
                  <ArrowRight data-icon="inline-end" aria-hidden="true" />
                </Button>
                <Button
                  size="xl"
                  variant="outline"
                  className="rounded-full border-white/25 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                  render={<Link href="/join" />}
                >
                  <Ticket data-icon="inline-start" aria-hidden="true" />
                  Join with a code
                </Button>
              </div>

              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
                {notes.map((note) => (
                  <li
                    key={note}
                    className="flex items-center gap-1.5 text-xs text-white/55"
                  >
                    <Check className="size-3.5 text-success" aria-hidden="true" />
                    {note}
                  </li>
                ))}
              </ul>
            </div>

            <div className="hidden shrink-0 lg:block" aria-hidden="true">
              <div className="relative flex size-44 items-center justify-center rounded-full border border-white/10 bg-white/5">
                <div className="absolute inset-4 rounded-full border border-dashed border-white/15" />
                <div className="flex size-20 items-center justify-center rounded-2xl bg-white/10 shadow-inner ring-1 ring-white/10">
                  <Plane
                    className="size-9 -rotate-12 text-white"
                    aria-hidden="true"
                  />
                </div>
                <span className="absolute -top-2 right-8 rounded-full bg-sunset px-2.5 py-1 text-[0.65rem] font-bold text-sunset-foreground shadow-lg">
                  Let&apos;s go
                </span>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
