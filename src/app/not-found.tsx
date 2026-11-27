import Link from "next/link";
import { Compass } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="flex min-h-dvh flex-col items-center justify-center bg-muted/20 px-4 py-16"
    >
      <div className="w-full max-w-lg">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <EmptyState
          icon={Compass}
          title="This route missed the flight"
          description="The page you're looking for doesn't exist, or it may have moved. Head back home to keep planning."
          action={
            <Button className="rounded-full" render={<Link href="/" />}>
              Back to home
            </Button>
          }
          secondaryAction={
            <Button
              variant="outline"
              className="rounded-full"
              render={<Link href="/dashboard" />}
            >
              Open the workspace
            </Button>
          }
          className="bg-card"
        />
      </div>
    </main>
  );
}
