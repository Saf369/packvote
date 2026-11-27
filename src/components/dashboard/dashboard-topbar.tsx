import Link from "next/link";
import { Suspense } from "react";
import { ChevronDown, Eye, LayoutDashboard, Map, Ticket, Users } from "lucide-react";

import { DashboardMobileNav } from "@/components/dashboard/dashboard-mobile-nav";
import { DashboardUserMenu } from "@/components/dashboard/dashboard-user-menu";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";

const previewLinks = [
  { label: "Workspace overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Trip workspace", href: "/trips/preview", icon: Map },
  { label: "Participant view", href: "/trip/preview", icon: Users },
  { label: "Join with a code", href: "/join", icon: Ticket },
] as const;

export function DashboardTopbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <DashboardMobileNav />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold tracking-tight">
            PackVote workspace
          </p>
          <p className="truncate text-[0.68rem] text-muted-foreground">
            Supabase-backed trip planning
          </p>
        </div>

        <Suspense fallback={<div className="h-8 w-24 animate-pulse rounded-full bg-muted" />}>
          <DashboardUserMenu />
        </Suspense>

        <Separator orientation="vertical" className="hidden h-6 sm:block" />

        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="outline" size="sm" className="rounded-full" />
            }
          >
            <Eye className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Preview pages</span>
            <span className="sm:hidden">Pages</span>
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Jump to a preview</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {previewLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <DropdownMenuItem
                    key={link.href}
                    render={<Link href={link.href} />}
                    className="gap-2"
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {link.label}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
