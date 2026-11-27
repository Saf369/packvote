import type { Metadata } from "next";
import { Suspense } from "react";
import { ClipboardCheck, Sparkles, Users } from "lucide-react";

import { AuthSetupNotice } from "@/components/auth/auth-shell";
import { TripForm } from "@/components/dashboard/trip-form";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/dal";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "New trip",
  description: "Create a real PackVote trip from your organizer workspace.",
};

export default function NewTripPage() {
  return (
    <Suspense fallback={<PageSkeleton bare label="Preparing trip form" />}>
      <NewTripContent />
    </Suspense>
  );
}

async function NewTripContent() {
  if (!hasSupabaseEnv()) {
    return (
      <div className="space-y-6">
        <AuthSetupNotice />
        <p className="text-sm text-muted-foreground">
          Configure Supabase to create and manage real trips.
        </p>
      </div>
    );
  }

  await requireUser();

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-5">
        <PageHeader
          eyebrow="Trip management"
          title="Create a trip"
          description="Work through four short sections. Everything is stored in Supabase and validated again on the server."
        />
        <TripForm mode="create" />
      </div>

      <aside className="space-y-4 lg:pt-24">
        <Card>
          <CardHeader>
            <CardTitle>What happens next</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4 text-sm">
              {[
                {
                  icon: ClipboardCheck,
                  title: "Start as a draft",
                  detail: "Review the details before opening preferences.",
                },
                {
                  icon: Users,
                  title: "Invite travelers",
                  detail: "Participants join with a private invitation token.",
                },
                {
                  icon: Sparkles,
                  title: "Move through the lifecycle",
                  detail: "Collect, analyze, recommend, and vote in order.",
                },
              ].map((item, index) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-ocean/10 text-ocean ring-1 ring-ocean/20">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground">
                        Step {index + 1}
                      </p>
                      <p className="text-sm font-medium">{item.title}</p>
                      <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
