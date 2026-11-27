import { Badge } from "@/components/ui/badge";
import { tripStatusLabel } from "@/lib/trips/status";

export function TripStatusBadge({
  status,
  archived = false,
}: {
  status: string;
  archived?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge
        variant="outline"
        className="border-ocean/25 bg-ocean/10 text-ocean"
      >
        {tripStatusLabel(status)}
      </Badge>
      {archived ? (
        <Badge variant="secondary" className="text-[0.65rem]">
          Archived
        </Badge>
      ) : null}
    </div>
  );
}
