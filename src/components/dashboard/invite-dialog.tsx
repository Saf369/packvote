"use client";

import Link from "next/link";
import { ArrowUpRight, Info, UserPlus } from "lucide-react";

import { CopyButton } from "@/components/shared/copy-button";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function InviteDialog({ tripId }: { tripId: string }) {
  const participantPath = `/trip/${encodeURIComponent(tripId)}`;
  const fullParticipantLink = () =>
    `${window.location.origin}${participantPath}`;

  return (
    <Dialog>
      <DialogTrigger
        render={<Button size="sm" className="rounded-full" />}
      >
        <UserPlus data-icon="inline-start" aria-hidden="true" />
        Invite travelers
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-[0.65rem]">
              Preview
            </Badge>
            <span className="text-xs text-muted-foreground">
              Trip code {tripId}
            </span>
          </div>
          <DialogTitle className="mt-2 text-lg">Invite your pack</DialogTitle>
          <DialogDescription>
            Share this link with your travelers. In this preview it opens the
            participant shell; live access and permissions arrive with accounts.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="participant-link">Participant link</Label>
          <div className="flex gap-2">
            <Input
              id="participant-link"
              readOnly
              value={participantPath}
              className="h-10"
              onFocus={(event) => event.currentTarget.select()}
            />
            <CopyButton
              value={fullParticipantLink}
              label="Copy"
              copiedLabel="Copied"
              size="default"
              className="shrink-0"
            />
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl bg-muted/60 p-3">
          <Info className="mt-0.5 size-4 shrink-0 text-ocean" aria-hidden="true" />
          <p className="text-xs leading-5 text-muted-foreground">
            Anyone with this link can preview the participant view. There are no
            private trip details stored yet.
          </p>
        </div>

        <DialogFooter showCloseButton>
          <Button
            variant="outline"
            render={<Link href={participantPath} />}
          >
            Open participant view
            <ArrowUpRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
