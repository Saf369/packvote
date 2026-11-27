import {
  Home,
  LayoutDashboard,
  Map,
  PlusCircle,
  Ticket,
  Users,
  type LucideIcon,
} from "lucide-react";

export type DashboardNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  match: "exact" | "prefix";
};

export const dashboardNav: DashboardNavItem[] = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: LayoutDashboard,
    match: "exact",
  },
  {
    label: "New trip",
    href: "/trips/new",
    icon: PlusCircle,
    match: "exact",
  },
  {
    label: "Trip preview",
    href: "/trips/preview",
    icon: Map,
    match: "prefix",
  },
  {
    label: "Participant view",
    href: "/trip/preview",
    icon: Users,
    match: "prefix",
  },
  {
    label: "Join a trip",
    href: "/join",
    icon: Ticket,
    match: "exact",
  },
  {
    label: "Back to site",
    href: "/",
    icon: Home,
    match: "exact",
  },
];
