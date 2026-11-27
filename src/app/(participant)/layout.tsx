import Link from "next/link";

import { ParticipantHeader } from "@/components/participant/participant-header";
import { Container } from "@/components/shared/container";

export default function ParticipantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-muted/20">
      <ParticipantHeader />
      <main id="main-content" className="flex-1">
        <Container className="max-w-4xl py-8 sm:py-12">{children}</Container>
      </main>
      <footer className="border-t border-border py-6">
        <Container className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© PackVote. Plan less. Go more.</p>
          <Link
            href="/join"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Join another trip
          </Link>
        </Container>
      </footer>
    </div>
  );
}
