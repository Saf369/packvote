"use client";

import Link from "next/link";
import {
  Columns3,
  LayoutDashboard,
  SlidersHorizontal,
  Sparkles,
  Vote,
  type LucideIcon,
} from "lucide-react";
import { usePathname } from "next/navigation";

import { useTripId } from "@/hooks/use-trip-id";
import { cn } from "@/lib/utils";

type TripTab = {
  label: string;
  segment: string;
  icon: LucideIcon;
  exact?: boolean;
};

const tabs: TripTab[] = [
  { label: "Overview", segment: "", icon: LayoutDashboard, exact: true },
  { label: "Preferences", segment: "/preferences", icon: SlidersHorizontal },
  { label: "Recommendations", segment: "/recommendations", icon: Sparkles },
  { label: "Compare", segment: "/compare", icon: Columns3 },
  { label: "Voting", segment: "/voting", icon: Vote },
];

export function TripTabs() {
  const pathname = usePathname();
  const tripId = useTripId();
  const base = `/trips/${encodeURIComponent(tripId)}`;

  return (
    <nav
      aria-label="Trip sections"
      className="-mb-px flex gap-1 overflow-x-auto border-b border-border"
    >
      {tabs.map((tab) => {
        const href = `${base}${tab.segment}`;
        const active = tab.exact
          ? pathname === href
          : pathname === href || pathname.startsWith(`${href}/`);
        const Icon = tab.icon;

        return (
          <Link
            key={tab.label}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex shrink-0 items-center gap-2 px-3 py-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              active
                ? "text-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
