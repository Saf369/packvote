"use client";

import { BadgeCheck, GripVertical, Trophy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

const sampleRanking = [
  {
    rank: 1,
    destination: "Lisbon, Portugal",
    note: "Coast, food, and a walkable old town",
    tone: "bg-ocean/15 text-ocean ring-ocean/30",
  },
  {
    rank: 2,
    destination: "Porto, Portugal",
    note: "River views and a slower pace",
    tone: "bg-sunset/15 text-sunset ring-sunset/30",
  },
  {
    rank: 3,
    destination: "Seville, Spain",
    note: "Warm evenings and great tapas",
    tone: "bg-secondary text-secondary-foreground ring-border",
  },
];

type SampleBallotDialogProps = {
  triggerClassName?: string;
  triggerLabel?: string;
};

export function SampleBallotDialog({
  triggerClassName,
  triggerLabel = "See a sample ballot",
}: SampleBallotDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="lg"
            className={triggerClassName}
          />
        }
      >
        {triggerLabel}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="gap-1">
              <BadgeCheck className="size-3" aria-hidden="true" />
              Example
            </Badge>
            <span className="text-xs text-muted-foreground">
              Ranked-choice ballot
            </span>
          </div>
          <DialogTitle className="mt-2 text-lg">
            Rank your destinations
          </DialogTitle>
          <DialogDescription>
            Drag your favorites into order. The group&apos;s combined rankings
            decide the winner — not the loudest chat message.
          </DialogDescription>
        </DialogHeader>

        <ol className="space-y-2">
          {sampleRanking.map((item) => (
            <li
              key={item.rank}
              className="flex items-center gap-3 rounded-xl border border-border bg-card p-3"
            >
              <GripVertical
                className="size-4 shrink-0 text-muted-foreground/60"
                aria-hidden="true"
              />
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                {item.rank}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {item.destination}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {item.note}
                </p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[0.65rem] font-semibold ring-1 ${item.tone}`}
              >
                {item.rank === 1 ? "Top pick" : `#${item.rank}`}
              </span>
            </li>
          ))}
        </ol>

        <Separator />

        <div className="flex items-start gap-3 rounded-xl bg-secondary/60 p-3">
          <Trophy className="mt-0.5 size-4 shrink-0 text-sunset" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">How the winner is chosen</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              If no destination has a majority, the lowest-ranked option is
              eliminated and those ballots transfer to the next choice. Repeat
              until one destination wins.
            </p>
          </div>
        </div>

        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  );
}
