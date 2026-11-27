import { Heart, MapPin, Sparkles, Star } from "lucide-react";

import { Badge } from "@/components/ui/badge";

const ranking = [
  { name: "Lisbon", value: 94, tone: "bg-ocean" },
  { name: "Porto", value: 87, tone: "bg-sunset" },
  { name: "Seville", value: 81, tone: "bg-primary/60" },
] as const;

const travelers = [
  { initials: "MA", tone: "bg-ocean text-ocean-foreground" },
  { initials: "JL", tone: "bg-sunset text-sunset-foreground" },
  { initials: "PS", tone: "bg-success text-white" },
  { initials: "DK", tone: "bg-primary text-primary-foreground" },
] as const;

export function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-[34rem]">
      <div
        aria-hidden="true"
        className="absolute -inset-10 -z-20 rounded-full bg-[radial-gradient(circle_at_65%_35%,color-mix(in_oklab,var(--ocean)_26%,transparent),transparent_65%)] blur-2xl"
      />

      <svg
        aria-hidden="true"
        viewBox="0 0 520 420"
        fill="none"
        className="absolute inset-0 -z-10 h-full w-full -scale-x-100 text-ocean/45"
      >
        <path
          d="M36 340C120 220 250 312 470 64"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="7 9"
          strokeLinecap="round"
        />
        <circle cx="36" cy="340" r="5" fill="currentColor" />
        <circle cx="470" cy="64" r="6" fill="var(--sunset)" />
      </svg>

      <div className="relative rounded-[2rem] border border-white/10 bg-navy shadow-2xl shadow-navy/25 ring-1 ring-white/5">
        <div className="relative aspect-[4/3.35] overflow-hidden rounded-[2rem]">
          <svg
            aria-hidden="true"
            viewBox="0 0 600 500"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0a1c36" />
                <stop offset="52%" stopColor="#155b7a" />
                <stop offset="100%" stopColor="#f0a463" />
              </linearGradient>
              <linearGradient id="hero-sea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0f6d86" />
                <stop offset="100%" stopColor="#083f55" />
              </linearGradient>
              <radialGradient id="hero-sun" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffe4a8" />
                <stop offset="45%" stopColor="#ffc46b" />
                <stop offset="100%" stopColor="#ffc46b" stopOpacity="0" />
              </radialGradient>
            </defs>

            <rect width="600" height="500" fill="url(#hero-sky)" />
            <circle cx="420" cy="170" r="120" fill="url(#hero-sun)" opacity="0.75" />
            <circle cx="420" cy="170" r="34" fill="#ffe3a3" />

            <path
              d="M0 306c70-20 120-12 186-32 55-17 98-46 160-42 64 4 108 34 174 30 30-2 58-10 80-20v258H0Z"
              fill="#0b3448"
              opacity="0.7"
            />
            <path
              d="M0 356c74-18 138-4 204-22 63-17 108-42 184-32 82 11 132 36 212 22v176H0Z"
              fill="url(#hero-sea)"
            />

            <g opacity="0.55" stroke="#b7ecf5" strokeWidth="2" strokeLinecap="round">
              <path d="M62 392c26-8 42-8 68 0" />
              <path d="M250 420c30-9 50-9 80 0" />
              <path d="M430 388c24-7 40-7 64 0" />
            </g>

            <g>
              <path d="M0 452c74-46 160-48 226-26 52 17 102 18 164-10 52-24 118-30 210 10v74H0Z" fill="#092a3b" />
              <g fill="#f3b276">
                <rect x="392" y="392" width="52" height="46" rx="3" />
                <rect x="452" y="374" width="38" height="64" rx="3" />
                <rect x="500" y="402" width="56" height="36" rx="3" />
              </g>
              <g fill="#0b1c2c">
                <rect x="402" y="404" width="8" height="12" rx="1" />
                <rect x="420" y="404" width="8" height="12" rx="1" />
                <rect x="462" y="388" width="7" height="11" rx="1" />
                <rect x="474" y="388" width="7" height="11" rx="1" />
                <rect x="510" y="414" width="8" height="10" rx="1" />
                <rect x="528" y="414" width="8" height="10" rx="1" />
              </g>
            </g>

            <g transform="translate(236 372)">
              <path d="M0 22 30 22 18 0Z" fill="#f8fafc" opacity="0.92" />
              <path d="M30 22 46 22 30 6Z" fill="#f8fafc" opacity="0.6" />
              <path d="M-2 24h50" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
            </g>
          </svg>

          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-4 sm:p-5">
            <Badge className="border border-white/20 bg-white/10 text-[0.68rem] font-medium text-white backdrop-blur-md">
              <Sparkles className="size-3" aria-hidden="true" />
              AI shortlist ready
            </Badge>
            <span className="flex size-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md">
              <Heart className="size-3.5" aria-hidden="true" />
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy via-navy/75 to-transparent px-5 pt-24 pb-5 sm:px-6 sm:pb-6">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[0.68rem] font-semibold text-white/90 ring-1 ring-white/15 backdrop-blur-md">
              <Star className="size-3 fill-sunset text-sunset" aria-hidden="true" />
              Top match · 94%
            </span>
            <h2 className="mt-2.5 flex items-center gap-2 font-heading text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Lisbon, Portugal
              <MapPin className="size-4 text-ocean" aria-hidden="true" />
            </h2>
            <p className="mt-1 text-sm text-white/65">
              Coast · food · late nights · 5–7 days
            </p>
          </div>
        </div>
      </div>

      <div className="absolute -top-5 -right-2 flex items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-2.5 shadow-xl shadow-navy/10 sm:-right-6">
        <div className="flex -space-x-2">
          {travelers.map((traveler) => (
            <span
              key={traveler.initials}
              className={`flex size-7 items-center justify-center rounded-full border-2 border-card text-[0.58rem] font-bold ${traveler.tone}`}
            >
              {traveler.initials}
            </span>
          ))}
        </div>
        <div>
          <p className="text-xs leading-none font-semibold">6 of 8</p>
          <p className="mt-1 text-[0.65rem] leading-none text-muted-foreground">
            travelers voted
          </p>
        </div>
      </div>

      <div className="relative z-10 mx-auto mt-3 w-[96%] rounded-2xl border border-border bg-card p-4 shadow-xl shadow-navy/10 sm:w-[92%]">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold">Group ranking</p>
          <Badge variant="secondary" className="text-[0.6rem]">
            Round 2
          </Badge>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {ranking.map((item, index) => (
            <div key={item.name}>
              <div className="flex items-center justify-between gap-1 text-[0.7rem]">
                <span className="flex min-w-0 items-center gap-1 font-medium">
                  <span className="flex size-3.5 shrink-0 items-center justify-center rounded-full bg-muted text-[0.5rem] text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-semibold tabular-nums">{item.value}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${item.tone}`}
                  style={{ width: `${item.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
