import { Container } from "@/components/shared/container";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type PageSkeletonProps = {
  label?: string;
  bare?: boolean;
  className?: string;
};

export function PageSkeleton({
  label = "Loading page",
  bare = false,
  className,
}: PageSkeletonProps) {
  const content = (
    <div className={cn("flex flex-col gap-8", className)}>
      <div className="space-y-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-9 w-full max-w-md" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-border bg-card p-5"
          >
            <Skeleton className="size-10 rounded-xl" />
            <Skeleton className="mt-5 h-4 w-2/3" />
            <Skeleton className="mt-2 h-3 w-full" />
            <Skeleton className="mt-2 h-3 w-4/5" />
          </div>
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  );

  if (bare) {
    return (
      <div aria-busy="true" aria-label={label}>
        {content}
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  return (
    <Container className="py-10 sm:py-14" aria-busy="true" aria-label={label}>
      {content}
      <span className="sr-only">{label}</span>
    </Container>
  );
}
