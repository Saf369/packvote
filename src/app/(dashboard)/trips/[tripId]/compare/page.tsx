import Link from "next/link";
import { Columns3, Compass } from "lucide-react";

import { DestinationComparison } from "@/components/dashboard/destination-comparison";
import { ManualDestinationForm } from "@/components/dashboard/manual-destination-form";
import { ShortlistPublisher } from "@/components/dashboard/shortlist-publisher";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getOrganizerComparison } from "@/lib/auth/dal";

export function generateStaticParams() {
  return [{ tripId: "preview" }];
}

export default async function TripComparisonPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;

  if (tripId === "preview") {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Destination comparison"
          title="Compare before you publish"
          description="Connect a real trip to compare budgets, activities, feasibility, accommodation, and compatibility side by side."
        />
        <EmptyState
          icon={Columns3}
          title="No trip connected to this preview"
          description="Open a real trip workspace to build and publish a shortlist."
          action={
            <Button className="rounded-full" render={<Link href="/dashboard" />}>
              Back to dashboard
            </Button>
          }
        />
      </div>
    );
  }

  const data = await getOrganizerComparison(tripId);
  const lockedLifecycle =
    data.tripStatus === "voting" || data.tripStatus === "completed";
  const canChange = !data.archivedAt && !lockedLifecycle;
  const shortlistedCount = data.destinations.filter(
    (item) => item.status === "shortlisted",
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Destination comparison · ${data.tripName}`}
        title="Compare and publish"
        description="Review every dimension side by side. Costs are estimates only, never live prices or availability."
        actions={
          <Badge variant="outline">
            {data.shortlist.publishedAt
              ? `Published · v${data.shortlist.version}`
              : "Not published"}
          </Badge>
        }
      />

      <Alert className="border-ocean/25 bg-ocean/5">
        <Compass aria-hidden="true" />
        <AlertTitle>Estimate-only planning</AlertTitle>
        <AlertDescription>
          PackVote does not fetch live travel prices. All per-person and nightly
          figures are planning estimates from the organizer or Gemini.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <DestinationComparison
            tripId={tripId}
            destinations={data.destinations}
            canChange={canChange}
          />
        </div>

        <aside className="space-y-4">
          <ShortlistPublisher
            tripId={tripId}
            publishedAt={data.shortlist.publishedAt}
            version={data.shortlist.version}
            shortlistedCount={shortlistedCount}
            canChange={canChange}
          />
          <ManualDestinationForm tripId={tripId} canChange={canChange} />
        </aside>
      </div>
    </div>
  );
}
