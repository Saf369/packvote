import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { Logo } from "@/components/shared/logo";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export function DashboardSidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-sidebar-border bg-sidebar lg:flex">
      <div className="flex h-16 items-center border-b border-sidebar-border px-5">
        <Logo />
      </div>

      <div className="flex-1 overflow-y-auto py-5">
        <Suspense
          fallback={
            <div className="space-y-2 px-6">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-9 w-full" />
              ))}
            </div>
          }
        >
          <SidebarNav />
        </Suspense>
      </div>

      <div className="border-t border-sidebar-border p-4">
        <div className="rounded-xl bg-secondary/70 p-3 ring-1 ring-border">
          <Badge
            variant="outline"
            className="gap-1 border-success/25 bg-background/60 text-[0.6rem]"
          >
            <ShieldCheck className="size-2.5 text-success" aria-hidden="true" />
            Secured
          </Badge>
          <p className="mt-2 text-xs leading-5 font-medium">
            D1 sessions and server-side authorization are active.
          </p>
          <Link
            href="/forgot-password"
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            Account recovery
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </aside>
  );
}
