"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type ErrorStateProps = {
  title?: string;
  description?: string;
  reset?: () => void;
};

export function ErrorState({
  title = "Something went off course",
  description = "We couldn't load this part of PackVote. Try again, or head back home while we regroup.",
  reset,
}: ErrorStateProps) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-24 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
        <TriangleAlert className="size-6" aria-hidden="true" />
      </div>
      <h1 className="mt-6 text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {description}
      </p>

      <Alert variant="destructive" className="mt-6 text-left">
        <TriangleAlert aria-hidden="true" />
        <AlertTitle>What you can do</AlertTitle>
        <AlertDescription>
          Retry the request. If the problem continues, return to the home page
          and try again in a moment.
        </AlertDescription>
      </Alert>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        {reset ? (
          <Button onClick={reset} type="button">
            Try again
          </Button>
        ) : null}
        <Button variant="outline" render={<Link href="/" />}>
          Back to home
        </Button>
      </div>
    </div>
  );
}
