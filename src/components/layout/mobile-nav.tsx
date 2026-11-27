"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, LogIn, Menu } from "lucide-react";

import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { siteConfig } from "@/lib/site";

export function MobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open navigation menu"
            className="rounded-full"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </SheetTrigger>
      <SheetContent side="right" className="w-[88%] sm:max-w-sm">
        <SheetHeader className="border-b border-border pb-4">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Links to PackVote features and account access.
          </SheetDescription>
          <Logo />
        </SheetHeader>

        <nav
          aria-label="Mobile navigation"
          className="flex flex-col gap-1 px-4"
        >
          {siteConfig.nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-xl px-3 py-3 text-base font-medium transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {item.label}
              <ArrowUpRight
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
          ))}
        </nav>

        <SheetFooter className="border-t border-border">
          <Button
            variant="outline"
            render={<Link href="/login" onClick={() => setOpen(false)} />}
          >
            <LogIn data-icon="inline-start" aria-hidden="true" />
            Log in
          </Button>
          <Button
            className="rounded-full"
            render={<Link href="/dashboard" onClick={() => setOpen(false)} />}
          >
            Get started
            <ArrowUpRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
