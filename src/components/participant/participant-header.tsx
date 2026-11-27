import Link from "next/link";
import { Luggage } from "lucide-react";

import { Container } from "@/components/shared/container";
import { Logo } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function ParticipantHeader() {
  return (
    <header className="border-b border-border bg-background/85 backdrop-blur-xl">
      <Container className="flex h-16 items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo />
          <Badge
            variant="outline"
            className="hidden gap-1 border-ocean/25 bg-ocean/5 text-[0.65rem] sm:inline-flex"
          >
            <Luggage className="size-3 text-ocean" aria-hidden="true" />
            Participant preview
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            render={<Link href="/dashboard" />}
          >
            Plan your own
          </Button>
        </div>
      </Container>
    </header>
  );
}
