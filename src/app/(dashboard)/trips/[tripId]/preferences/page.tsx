import { CheckCircle2, Clock3, FileText, Lock, Users } from "lucide-react";

import { PreferenceCollectionControls } from "@/components/dashboard/preference-collection-controls";
import { PreferenceProgress } from "@/components/dashboard/preference-progress";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPreferenceDashboard } from "@/lib/auth/dal";

export function generateStaticParams() {
  return [{ tripId: "preview" }];
}

function statusDetails(status: "submitted" | "draft" | "none") {
  if (status === "submitted") {
    return { label: "Submitted", icon: CheckCircle2, className: "text-success" };
  }
  if (status === "draft") {
    return { label: "Draft saved", icon: FileText, className: "text-ocean" };
  }
  return { label: "Pending", icon: Clock3, className: "text-muted-foreground" };
}

export default async function TripPreferencesPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;

  if (tripId === "preview") {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Preference collection"
          title="Preferences dashboard"
          description="Submitted and pending travelers, live progress, and collection controls appear here for a real trip."
        />
        <EmptyState
          icon={Lock}
          title="Connect a real trip to collect preferences"
          description="Invite travelers, open a real trip page, and their private survey status will appear here. Individual answers are never exposed in this dashboard."
        />
      </div>
    );
  }

  const data = await getPreferenceDashboard(tripId);
  const closed = Boolean(data.closedAt);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Preference collection · ${data.tripName}`}
        title="Preferences dashboard"
        description="Track who has submitted, nudge the pending travelers, and control when collection closes."
        actions={
          <Badge variant={closed ? "secondary" : "default"}>
            {closed ? "Collection closed" : "Collection open"}
          </Badge>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <PreferenceProgress
            tripId={tripId}
            initialCounts={{
              submitted: data.submitted,
              total: data.total,
              pending: data.pending,
            }}
            closedAt={data.closedAt}
          />

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Travelers</CardTitle>
                <Badge variant="outline" className="gap-1 text-[0.65rem]">
                  <Users className="size-3" aria-hidden="true" />
                  {data.total} joined
                </Badge>
              </div>
              <CardDescription>
                Status only. Budget, dates, and survey answers stay private.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.participants.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No travelers have joined yet"
                  description="Share invitations from the overview page. Joined travelers will appear here automatically."
                />
              ) : (
                <ul className="divide-y divide-border">
                  {data.participants.map((participant) => {
                    const details = statusDetails(participant.preferenceStatus);
                    const Icon = details.icon;
                    return (
                      <li
                        key={participant.id}
                        className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{participant.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {participant.email ?? "No email on file"}
                            {participant.submittedAt
                              ? ` · Submitted ${new Date(participant.submittedAt).toLocaleString()}`
                              : participant.updatedAt
                                ? ` · Draft updated ${new Date(participant.updatedAt).toLocaleString()}`
                                : ""}
                          </p>
                        </div>
                        <Badge
                          variant={participant.preferenceStatus === "submitted" ? "secondary" : "outline"}
                          className={`w-fit gap-1 ${details.className}`}
                        >
                          <Icon className="size-3" aria-hidden="true" />
                          {details.label}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Collection controls</CardTitle>
            <CardDescription>
              Decide when travelers can submit or edit their answers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PreferenceCollectionControls
              tripId={tripId}
              closedAt={data.closedAt}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
