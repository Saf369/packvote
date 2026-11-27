# PackVote

PackVote is a group trip planning app that brings destination ideas, private preferences, and ranked-choice votes into one calm workspace. This branch contains the Phase 1 UI foundation, Phase 2 Supabase auth/authorization, and Phase 3 trip management with a live organizer dashboard.

## Stack

- Next.js 16.4.6 App Router, React 19.3, TypeScript
- Tailwind CSS 4.3 with shadcn v4 / Base UI (`base-nova`)
- Supabase Auth + Postgres with `@supabase/supabase-js` and `@supabase/ssr`
- Node 20.20+ (Supabase packages are pinned to versions compatible with Node 20)

## Quick start

```bash
npm install
cp .env.example .env.local
# Fill in your Supabase project URL and anon/publishable key
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Your Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public anon/publishable key. RLS is the security boundary. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No | Accepted as a fallback alias for newer Supabase projects. |
| `NEXT_PUBLIC_SITE_URL` | No | Absolute base URL used when an auth origin header is unavailable. |

Never add a service-role key to `.env.local` as a `NEXT_PUBLIC_*` variable or to any client-side module. PackVote does not use one.

### Supabase setup

1. Create a Supabase project.
2. In **Authentication → URL Configuration**, add these redirect URLs:
   - `http://localhost:3000/auth/confirm`
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/reset-password`
   - the same paths on your deployed domain.
3. Apply migrations in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_policies.sql`
   - `supabase/migrations/0003_trip_management.sql`

   Paste each file into the Supabase SQL editor, or use `supabase db push` if you use the Supabase CLI.

The first migration creates `profiles`, `trips`, `invitations`, `participants`, `preferences`, `destinations`, `votes`, `prompts`, and `ai_usage` with UUID primary keys, foreign keys, indexes, check/unique constraints, and `updated_at` triggers. It also adds a trigger that creates a profile from each new Auth user, so profile creation never trusts a client-supplied user ID.

The second migration enables RLS on every table and adds helpers/policies:

- Organizers can only read and mutate trips they own.
- Participants can read only the trip they were invited to and only their own preferences and votes.
- Invitation tokens are high-entropy values; only their SHA-256 hashes are stored.
- Raw tokens are sent from the Next.js server as the `x-participant-token` header and kept in an HttpOnly cookie (`packvote_participant`).
- Prompt templates have no client policy; AI usage is limited to the trip organizer.

The third migration adds `preferred_destinations`, `additional_requirements`, and `archived_at` to `trips`. It replaces the old `planning` status with the full lifecycle (`draft`, `collecting`, `analyzing`, `recommendations_ready`, `voting`, `completed`, `cancelled`) and adds a database trigger that rejects invalid transitions. Archived trips keep their status but are excluded from active dashboard counts until restored.

### Trip management

- `/dashboard` — Supabase-backed totals for trips, active trips, joined participants, pending/completed survey responses, and the six most recently updated trips.
- `/trips/new` — four-section creation form with Zod date/budget/category validation and server-side ownership.
- `/trips/[tripId]` — real overview with budget, dates, organizer, participant counts, survey progress, recommendation status, and voting status.
- `/trips/[tripId]/edit` — organizer-only configuration editor.
- Trip actions live in `src/app/actions/trips.ts`: create, update, delete, archive, restore, and status change. Every mutation calls `requireUser()` and an explicit organizer ownership check before writing, then revalidates affected paths.

Allowed status transitions are defined once in `src/lib/trips/status.ts` and mirrored by the SQL trigger in migration 0003. Examples: `draft → collecting`, `collecting → analyzing`, `analyzing → recommendations_ready`, `recommendations_ready → voting`, `voting → completed`, and any active stage may move to `cancelled`. `completed` and `cancelled` are terminal; archived trips cannot change status until restored.

Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are used. The dashboard and trip pages never receive a service-role key.

### Auth and protected routes

- `/login` — password sign-in
- `/signup` — registration with profile creation
- `/forgot-password` — recovery link request
- `/reset-password` — set a new password after following a recovery link
- `/auth/callback` — PKCE code exchange
- `/auth/confirm` — email OTP confirmation/recovery
- `/dashboard` and non-preview `/trips/*` — protected organizer routes
- Real `/trip/[tripId]` pages require a verified participant invitation token

Preview pages `/trips/preview`, `/trip/preview`, and their nested routes intentionally bypass auth guards so the Phase 1 UI remains explorable without credentials.

Session cookies are refreshed in `src/proxy.ts` using `getClaims()`, not the client-writable `getSession()` result. Server Components that read sessions are wrapped in `<Suspense>` for Cache Components compatibility.

### Participant invitations

An organizer can create an invitation with the `public.create_invitation` RPC:

```sql
select public.create_invitation(
  p_trip_id => 'trip-uuid',
  p_name => 'Alex',
  p_email => 'alex@example.com',
  p_token => encode(gen_random_bytes(32), 'hex'),
  p_expires_at => now() + interval '7 days'
);
```

The raw token goes in the invite link. It is never stored in Postgres. When a participant submits it at `/join`, `public.accept_invitation` verifies it, marks the participant joined, and the server stores the raw token only in an HttpOnly cookie. RLS resolves that token on every request via `public.current_participant_id()`.

## Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm run lint       # ESLint
npm run typecheck  # TypeScript only
npm test           # static + optional live Supabase tests
```

### Tests

Static tests always run and check migration shape, RLS coverage, client separation, proxy behavior, trip lifecycle/action coverage, dashboard/detail rendering, and the absence of service-role usage.

Live Supabase tests in `tests/live-supabase.test.mjs` run only when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set. They cover signup/profile creation, session sign-out/in, anon data isolation, and real authenticated trip CRUD with lifecycle transitions, archive/restore, and cross-organizer isolation. If email confirmation is enabled, session-dependent portions skip until test users are confirmed.

For the full participant permission matrix, run `supabase/tests/rls_permissions.sql` in the Supabase SQL editor. For trip CRUD and organizer-only authorization, run `supabase/tests/trip_management.sql`. Both scripts create temporary users/trips in a transaction and roll everything back. They verify forged organizer IDs, cross-trip reads, cross-participant preference writes, cross-trip votes, revoked tokens, invalid transitions, archive locks, and unauthorized trip updates/deletes.

## Project status

See `PROJECT_PROGRESS.md` for the phase-by-phase checklist, test results, and known limits.
