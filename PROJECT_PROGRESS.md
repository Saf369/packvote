# PackVote progress

## Phase 1 — UI foundation (complete)

- Design system: Tailwind 4 theme tokens, Inter + Plus Jakarta Sans, light/dark/system themes, responsive layout primitives.
- Marketing site: hero, features, how-it-works, preferences, voting, AI, sample ballot/preference dialogs, final CTA, footer.
- Route groups: marketing, dashboard, participant.
- Dashboard shell: sidebar, mobile nav, topbar, trip cards, tabs, invite and trip-code dialogs.
- Participant shell: trip overview, preferences, ranked-choice voting UI.
- Honest states: loading skeletons, error boundaries, not-found page, preview labels.
- Final CTAs updated to point at real account creation (`/signup`) now that auth exists.
- Preview routes remain intentionally accessible without credentials:
  `/trips/preview`, `/trip/preview`, and nested preview pages.

## Phase 2 — Supabase, auth, RLS (complete in code)

### Database

- `supabase/migrations/0001_initial_schema.sql`
  - All nine required tables with UUID primary keys.
  - Foreign keys, indexes, named and inline check constraints, unique constraints.
  - `updated_at` triggers on mutable tables.
  - `auth.users` trigger creates a profile from verified Auth metadata.
- `supabase/migrations/0002_rls_policies.sql`
  - RLS enabled on every table.
  - Organizer-only writes and reads scoped to `auth.uid()`.
  - Participant access via `public.current_participant_id()` and hashed invite tokens.
  - Secure RPCs: `create_invitation`, `accept_invitation`, `get_invitation_details`.
  - No client-supplied organizer IDs; server-side ownership checks in `src/lib/auth/dal.ts`.

### Authentication

- Separate browser/server Supabase clients (`src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`).
- Cookie-based SSR sessions with `@supabase/ssr`; proxy refreshes via `getClaims()`.
- Server actions for signup, signin, logout, recovery request, and password update.
- Route handlers for email confirmation (`/auth/confirm`) and PKCE callback (`/auth/callback`).
- Protected dashboard, real organizer trip pages, and real participant trip pages.
- Polished login, signup, forgot-password, and reset-password pages with `useActionState`, field errors, pending states, config notice, and password visibility toggles.
- Dashboard user menu with logout action.
- Live invite-token join form with HttpOnly cookie storage.

### Security decisions

- Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are used. A publishable-key alias is accepted, but no service-role key exists anywhere in app code or `.env.example`.
- Invite tokens are high entropy; only SHA-256 hashes are stored in `invitations.token_hash` and `participants.access_token_hash`.
- The raw invite token is forwarded from the server as `x-participant-token`; RLS helpers read that header through PostgREST's `request.headers`.
- `getClaims()` verifies JWTs before protected routes are allowed. DAL ownership checks repeat authorization inside Server Actions/Components.

## Phase 3 — Trip management and dashboard (complete in code)

### Dashboard

- `/dashboard` reads Supabase through `getDashboardData()` and shows total trips, active trips, total participants, pending survey responses, completed surveys, and the six most recently updated trips.
- Active counts exclude archived, completed, and cancelled trips. Participant/survey counts include non-archived trips and come from joined participants and their real `preferences` rows, never mock arrays.
- Recent trips link to their real detail pages and show live status, participant count, survey ratio, and updated date.

### Create and manage trips

- `src/lib/trips/validation.ts` uses Zod for every create/edit field, with cross-field checks for budget order, real calendar dates, future start dates on new trips, date order, and destination-category selection.
- `src/components/dashboard/trip-form.tsx` implements a four-section form with field-level errors, preserved values, and pending states.
- `src/app/actions/trips.ts` implements create, view support through the DAL, edit, delete, archive, restore, and status change. Every mutation verifies the signed-in user and organizer ownership, then revalidates affected paths.
- `src/app/(dashboard)/trips/new/page.tsx` and `src/app/(dashboard)/trips/[tripId]/edit/page.tsx` use real Supabase data and the same validated form.
- Preview routes remain honest: `/trips/preview` still uses the sample shell and cannot be edited as a real trip.

### Trip details

- `/trips/[tripId]` shows the real overview, description, destination categories, requirements, budget, dates, organizer identity, participant/invite counts, survey completion, recommendation status, and voting status.
- Recommendation and voting states are derived from stored `destinations`, `votes`, and `ai_usage` rows plus the trip lifecycle.
- Organizer-only controls provide status changes, archive/restore, and confirmed deletion.

### Lifecycle and security

- Seven states are supported: `draft`, `collecting`, `analyzing`, `recommendations_ready`, `voting`, `completed`, `cancelled`.
- `src/lib/trips/status.ts` defines allowed transitions for both the server action and UI. `supabase/migrations/0003_trip_management.sql` mirrors the map in a database trigger and blocks status changes while archived.
- RLS still limits trip reads/writes to the organizer (or a token-authorized participant for read-only access), and server actions repeat the ownership check independently of RLS.

### Tests

- `tests/trip-management.test.mjs` checks migration fields/statuses, transition map, full CRUD action coverage, validation messages, dashboard/detail rendering, and SQL test assertions.
- `tests/security.test.mjs` also asserts that trip mutations call `requireUser()`, `requireOrganizerTrip()`, and filter by `organizer_id`.
- `tests/live-supabase.test.mjs` adds an authenticated CRUD lifecycle test with a second organizer to prove cross-organizer isolation.
- `supabase/tests/trip_management.sql` exercises create/read/update/delete, valid and invalid transitions, archive locks, unauthorized organizer writes, and participant config writes in a rolled-back transaction.

## Verification

Run on 2026-11-27 in the working directory:

| Check | Result |
| --- | --- |
| `npm test` | Pass: 16 passing, 0 failing, 4 skipped (live tests require Supabase credentials / SQL editor). |
| `npm run lint` | Pass, no ESLint errors. |
| `npm run typecheck` | Pass, no TypeScript errors. |
| `npm run build` | Pass; 23 static pages generated, auth route handlers and proxy dynamic as expected. |

Static tests cover schema shape, RLS policy presence, hashed invite tokens, trip lifecycle/action coverage, dashboard and trip detail rendering, SQL test assertions, browser/server client separation, proxy claim verification, auth action presence, and service-role absence.

Live Supabase tests are written but skipped because no project URL/anon key was provided. They will run automatically when those variables are present. The full participant permission matrix (`supabase/tests/rls_permissions.sql`) and trip CRUD/authorization matrix (`supabase/tests/trip_management.sql`) must be run manually in the SQL editor because they create temporary auth users.

Browser QA repeated on the production build for `/trips/preview`, authenticated-route redirect behavior, and the workspace shell. No application console errors were observed. Live dashboard and trip CRUD screens require configured Supabase credentials and are covered by the optional live tests.

## Remaining work / limits

- Preference collection UI, destination suggestion generation, vote submission UI, and Gemini integration are not part of this phase. Their tabs remain honest preview shells, and real trip details derive recommendation/voting status from whatever is stored in Supabase.
- Email confirmation, recovery emails, and live RLS enforcement cannot be verified until a real Supabase project is configured.
- All Phase 1, Phase 2, and Phase 3 changes remain uncommitted on top of scaffold commit `9e606ac`.
