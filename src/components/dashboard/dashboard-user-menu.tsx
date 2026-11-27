import Link from "next/link";
import { LogOut } from "lucide-react";

import { signOutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/dal";

export async function DashboardUserMenu() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <Button size="sm" variant="outline" render={<Link href="/login" />}>
        Sign in
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <div className="hidden text-right sm:block">
        <p className="max-w-32 truncate text-xs font-semibold">
          {user.fullName}
        </p>
        <p className="max-w-32 truncate text-[0.65rem] text-muted-foreground">
          {user.email}
        </p>
      </div>
      <form action={signOutAction}>
        <Button type="submit" size="sm" variant="ghost" aria-label="Log out">
          <LogOut aria-hidden="true" />
          <span className="hidden md:inline">Log out</span>
        </Button>
      </form>
    </div>
  );
}
