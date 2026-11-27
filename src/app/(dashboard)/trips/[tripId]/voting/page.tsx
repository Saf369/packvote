import Link from "next/link";
import { ArrowRight, ListOrdered, Trophy, Vote } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { SampleBallotDialog } from "@/components/shared/sample-ballot-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function generateStaticParams() {
  return [{ tripId: "preview" }];
}

const rounds = [
  {
    icon: ListOrdered,
    title: "Everyone ranks the shortlist",
    description: "First, second, third — no strategic voting required.",
  },
  {
    icon: Vote,
    title: "Lowest option is eliminated",
    description: "Those ballots transfer to the next choice in each round.",
  },
  {
    icon: Trophy,
    title: "A broad-support winner emerges",
    description: "The result reflects the group, not just the loudest voice.",
  },
] as const;

export default function TripVotingPage() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <EmptyState
        icon={Vote}
        title="No ballot is open yet"
        description="Ranked-choice voting needs real travelers and a destination shortlist. This tab is wired for the voting layout; the ballot and live rounds will connect once trips are stored."
        action={
          <SampleBallotDialog triggerLabel="View a sample ballot" />
        }
        secondaryAction={
          <Button
            variant="outline"
            className="rounded-full"
            render={<Link href="/#voting" />}
          >
            How ranked-choice works
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        }
        className="min-h-[340px] bg-card"
      />

      <Card>
        <CardHeader>
          <CardTitle>How a round runs</CardTitle>
          <CardDescription>A transparent, repeatable process.</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-4">
            {rounds.map((round, index) => {
              const Icon = round.icon;
              return (
                <li key={round.title} className="flex gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground ring-1 ring-border">
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold">
                      {index + 1}. {round.title}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {round.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
