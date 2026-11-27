"use client";

import { Button } from "@/components/ui/button";

import "./globals.css";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full items-center justify-center bg-background p-6 text-foreground antialiased">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-xl">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-2xl text-destructive">
            !
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            PackVote hit an unexpected error. Try reloading the page.
          </p>
          <Button className="mt-6" onClick={reset} type="button">
            Reload PackVote
          </Button>
        </div>
      </body>
    </html>
  );
}
