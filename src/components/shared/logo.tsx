import Link from "next/link";

import { cn } from "@/lib/utils";

type LogoProps = {
  className?: string;
  href?: string;
  showWordmark?: boolean;
};

export function Logo({ className, href = "/", showWordmark = true }: LogoProps) {
  return (
    <Link
      href={href}
      aria-label="PackVote home"
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm ring-1 ring-primary/20 transition-transform duration-200 group-hover:-rotate-3">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="size-5"
        >
          <path
            d="M12 21s6.6-5.3 6.6-10.4a6.6 6.6 0 1 0-13.2 0C5.4 15.7 12 21 12 21Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="m8.8 10.4 2.1 2.1 4.3-4.3"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-1 size-2.5 rounded-full border-2 border-background bg-sunset"
        />
      </span>
      {showWordmark ? (
        <span className="font-heading text-[1.15rem] font-extrabold tracking-tight text-foreground">
          Pack<span className="text-primary">Vote</span>
        </span>
      ) : null}
    </Link>
  );
}
