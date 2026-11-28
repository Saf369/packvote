# PackVote progress

## Phase 1 — UI foundation (complete)

- Design system: Tailwind 4 theme tokens, Inter + Plus Jakarta Sans, light/dark/system themes, responsive layout primitives.
- Marketing site: hero, features, how-it-works, preferences, voting, AI, sample ballot/preference dialogs, final CTA, footer.
- Route groups: marketing, dashboard, participant.
- Dashboard shell: sidebar, mobile nav, topbar, trip cards, tabs, invite and trip-code dialogs.
- Participant shell: trip overview, preferences, ranked-choice voting UI.
- Honest states: loading skeletons, error boundaries, not-found page, preview labels.
- Final CTAs point at real account creation (`/signup`).
- Preview routes remain accessible without credentials: `/trips/preview`, `/trip/preview`, and nested preview pages.

## Phases 2–3 — Auth and trip management (preserved, migrated in 3.5)

- Auth, organizer CRUD, participant join/preferences/voting, dashboard metrics, and status lifecycle behavior are intact.
- The Supabase-specific implementation was replaced by D1/Drizzle and D1-backed sessions; no phase was restarted or repeated.

## Phase 3.5 — Cloudflare migration (complete)

### Stage 1 — Audit

- Confirmed the app previously used only Supabase for auth/database and had no Drizzle, Wrangler, D1 query, or Durable Object implementation.
- Confirmed the target remote D1 contained only Cloudflare's internal `_cf_KV` table and that no Workers were deployed.
- Confirmed repository Supabase credentials were placeholders, so there was no live user data to migrate.

### Stage 2 — Infrastructure

- Installed `@opennextjs/cloudflare`, `drizzle-orm`, `drizzle-kit`, `wrangler`, Cloudflare worker types, and local SQLite test tooling; removed `@supabase/*`.
- Added `wrangler.jsonc` attaching the existing `packvote` D1 database by name/id and binding `TRIP_ROOM` to a SQLite-backed `TripRoom` class.
- Added `worker.ts` so the Next.js app runs as one Worker, with OpenNext's fetch handler and the DO class export.
- Added `open-next.config.ts`, `initOpenNextCloudflareForDev()`, `public/_headers`, generated Cloudflare types, and Cloudflare/Drizzle scripts.
- Documented bindings, secrets, commands, and deployment order in `CLOUDFLARE.md`.

### Stage 3 — Data and auth

- Added `src/lib/db/schema.ts` with 11 application tables, indexes, checks, and foreign keys.
- Added `migrations/0000_initial.sql` and `migrations/0001_triggers.sql`; timestamp/status/vote triggers run in D1.
- Rewrote the DAL and all relevant server actions with Drizzle queries against the `DB` binding.
- Replaced Supabase Auth with PBKDF2 password hashes, opaque hashed session cookies, D1 sessions, one-time reset tokens, and an optional HTTPS email webhook.
- Rewrote participant authorization to hash tokens and scope access to a single trip.

### Stage 4 — Durable Objects realtime

- Added `TripRoom` using `getByName(tripId)`, WebSocket upgrades, tagged sockets, in-memory presence, SQLite event-id dedupe, keepalive, and alarm cleanup.
- Added an authorized WebSocket route that strips client-supplied identity headers and forwards trusted organizer/participant identity.
- Added typed publish helpers and integrated `notifyVotingClosed()` after the D1 status update is committed; helpers exist for preference, vote, and destination events.
- Added a reconnecting client hook and participant presence UI.

### Stage 5 — Cleanup and tests

- Removed obsolete Supabase client/server/env modules, auth callback/confirm routes, Supabase SQL/test directories, and stale env references.
- Rewrote tests to cover D1 migrations/constraints/triggers, auth/session security, Drizzle usage, Worker/DO config, persistence-before-broadcast, and client reconnection.
- Updated `.env.example`, `.dev.vars.example`, `README.md`, `ARCHITECTURE.md`, and `CLOUDFLARE.md`.

### Stage 6 — Verification

| Check | Result |
| --- | --- |
| `npm test` (Node 22.23.5) | 32/32 passing |
| `npm run typecheck` | passing |
| `npm run lint` | passing |
| `npm run build` | passing |
| `npx opennextjs-cloudflare build` | passing; `.open-next/worker.js` generated |
| `npx wrangler deploy --dry-run` | passing; `DB`, `TRIP_ROOM`, `ASSETS`, `WORKER_SELF_REFERENCE` bindings confirmed |
| `npm run db:migrate:local` | 2 migrations applied (39 + 13 statements) |
| `npm run db:migrate:remote` | 2 migrations applied to existing D1 (39 + 13 statements) |
| Remote `sqlite_master` verification | 12 tables, 39 indexes, 6 triggers |

Known non-blocking warnings:

- `next dev` reports that internal Durable Objects cannot run in that dev mode. Use `npm run preview` or a deployed Worker for WebSockets.
- OpenNext reports Node.js middleware support as experimental and Cache Components as not fully supported on Cloudflare; the production build and dry-run succeed.

## Phase 4 — Secure invitations and participant management (complete)

### Stage 1 — Audit and data model

- Confirmed the Phase 3.5 schema already has `invitations.token_hash`, `expires_at`, `revoked_at`, `participants.access_token_hash`, participant status, and the required unique/check constraints.
- Reused those tables without a migration: one invitation maps to one single-use participant through the shared SHA-256 token hash.
- Added `participantLimit` to `requireOrganizerTrip()` and a cached, organizer-scoped `getTripParticipants()` query that left-joins invitations for status display.

### Stage 2 — Server actions and security

- Added `src/app/actions/invitations.ts` with create, revoke, and remove actions. Every action calls `requireOrganizerTrip()` before reading or writing trip data.
- `createInvitationAction()` generates a 32-byte CSPRNG token with `randomToken(32)`, stores only its SHA-256 hash, creates the linked `invited` participant, enforces the trip participant limit, blocks duplicate trip emails, validates a 1/7/30-day expiry, and returns the raw `/join?token=…` link once.
- `revokeInvitationAction()` sets `revoked_at` and marks the linked participant `declined` so both the invite link and an active participant session stop working.
- `removeParticipantAction()` revokes the linked invitation, deletes the participant, and relies on foreign keys to cascade preferences and votes.
- Updated `joinTripAction()` to reject revoked, expired, or already-used tokens, restore a valid session for an already-joined participant without creating a duplicate row, set the HttpOnly participant cookie, and revalidate organizer/participant paths.
- Server validation owns expiry, revocation, trip ownership, and token checks; the browser never supplies an identity or authorization decision.

### Stage 3 — Realtime and UI

- Added `participant_joined` and `participant_left` typed DO events with `notifyParticipantJoined()` / `notifyParticipantLeft()` helpers.
- D1 writes are committed first; broadcasts are best-effort and cannot undo a successful mutation. Organizer removal and revocation of a joined participant publish `participant_left`.
- Added an invitation manager with traveler name/email, expiry choice, one-time generated link, copy button, Web Share API button, and WhatsApp share button.
- Added a participant list with joined/invited/revoked badges, link expiry state, revoke controls, and remove controls.
- Updated `/join?token=…` to read `searchParams` inside Suspense and prefill the invitation token form; added live event labels for join/leave notices.

### Stage 4 — Verification and tooling

- No schema change was needed, so no new migration was generated or applied; the existing 2 migrations remain current.
- Added `tests/invitations.test.mjs` covering token hashing/uniqueness, expiry checks, revocation, duplicate registration, cross-trip authorization, removal cascade, and persistence-before-broadcast ordering; extended `tests/cloudflare.test.mjs` with the new event types/helpers.
- Ignored generated `.open-next/**` output in ESLint and added a local type declaration for the generated Worker import so typecheck works before and after an OpenNext build.
- Re-ran the full verification suite under Node 22.23.5: 32/32 tests, typecheck, lint, production build, OpenNext Cloudflare build, and Wrangler dry-run all pass.

## Phase 5 — Travel preference collection (complete)

### Stage 1 — Data model and migration

- Extended `trips` with `preferences_closed_at` so collection open/closed state is independent of the trip lifecycle.
- Extended `preferences` with `transportation_preferences`, `special_requirements`, `additional_comments`, `status` (`draft`/`submitted`), `submitted_at`, and a `preferences_status_idx` index.
- Generated `migrations/0002_preferences_collection.sql` with Drizzle, then replaced the generated table recreation with `ALTER TABLE ADD COLUMN` statements plus triggers so existing rows and foreign keys survive the upgrade.
- Added triggers that refresh timestamps for the new columns, reject invalid submission state, block writes after collection closes, and block close/reopen changes on archived trips.
- Applied migration 0002 locally and remotely; re-running either migration reports no work. Remote verification found 14 tables, 40 indexes, and 11 triggers.

### Stage 2 — Validation and server actions

- Added `src/lib/preferences/validation.mjs` with typed option lists, a lenient draft schema, a strict submission schema, `FormData` parsing, and Zod field errors.
- Drafts may be incomplete; submission requires name, budget, a valid date range, and at least one choice in every preference category. Budgets and ISO dates are range/format checked, and end dates cannot precede start dates.
- Added `src/app/actions/preferences.ts`. `savePreferencesAction()` uses the participant cookie only, upserts one row per participant, updates the participant name, enforces closure, revalidates all affected paths, and broadcasts aggregate progress after the D1 write commits.
- Added organizer-only `closePreferenceCollectionAction()` and `reopenPreferenceCollectionAction()` with archived-trip guards and typed closure/reopen events.

### Stage 3 — Participant experience

- Added a responsive five-step survey at `/trip/[tripId]/preferences` with save-draft, save-and-continue, review, and confirmation states.
- Participants can edit submitted answers while collection is open; closed collection shows a locked state and submitted participants keep their confirmation.
- Live `preferences_closed` / `preferences_reopened` room events update the survey without a reload.
- Linked the survey from the participant landing page with dynamic `Ready`, `In progress`, `Done`, and `Closed` states.

### Stage 4 — Organizer dashboard

- Added `/trips/[tripId]/preferences` with a cached, organizer-scoped `getPreferenceDashboard()` query.
- The dashboard shows submitted/pending counts, a live aggregate progress card, and a traveler status list. It never exposes individual budgets, dates, or answers.
- Close/reopen controls publish typed events and are disabled by archived-trip rules.

### Stage 5 — Verification

- Added `tests/preferences.test.mjs` covering draft/submission validation, budget/date/option checks, form parsing, defaults, state constraints, closure/reopening, editing, concurrent submission upserts, authorization, and aggregate-only broadcasts.
- Extended `tests/schema.test.mjs` to apply migration 0002 and `tests/cloudflare.test.mjs` for the renamed aggregate preference events.
- Re-ran the full suite: 39/39 tests, typecheck, lint, production build, OpenNext Cloudflare build, Wrangler dry-run, and `drizzle-kit check` all pass.

## Phase 6 — Gemini destination recommendations (complete in code)

### Stage 1 — Data model and migration

- Extended `prompts` with `variant` and `traffic_weight`, and changed the uniqueness boundary to `(prompt_name, version, variant)` so A/B variants can coexist.
- Extended `ai_usage` with prompt name/variant/selection, request fingerprint, score weights, attempts, error message, and richer status/token/cost metadata.
- Extended `destinations` with region/country, accommodation options, suitability explanation, score breakdown, potential conflicts, generation link, and acceptance fields.
- Added `migrations/0003_recommendation_engine.sql` using safe `ALTER TABLE`, index changes, and guard triggers instead of destructive table recreation. It was generated as a Drizzle snapshot/journal entry, then hand-reviewed for D1 safety.
- Applied `0003` to local D1 only; a second local run reports no work. Remote D1 was intentionally left at `0002` and was **not** migrated or deployed.

### Stage 2 — Aggregate-only AI pipeline

- Added pure modules under `src/lib/ai/`: constants, stable hashing, preference aggregation, prompt rendering, Zod response schema, config, Gemini orchestration, deterministic scoring, and shared types.
- `aggregatePreferences()` reduces submitted surveys to ranges, sorted counts, months, and constraint counts. Individual names, emails, participant ids, budgets, dates, and free-text answers never enter the prompt, usage row, or room events.
- `src/lib/ai/prompts.ts` seeds versioned prompts into D1, selects weighted A/B variants with a deterministic trip-scoped bucket, supports explicit env overrides, and validates template placeholders.
- `src/lib/ai/client.ts` imports `server-only` and the official `@google/genai` SDK. `runGeneration()` disables SDK auto-retry, applies bounded retries with bounded backoff, classifies quota/rate-limit errors, enforces a timeout, and separates transient from non-retryable failures.
- Gemini uses `responseMimeType: "application/json"` and `responseJsonSchema` derived from the strict Zod destination schema. Malformed JSON or schema drift is rejected before persistence.
- Requests are deduplicated by a stable fingerprint of aggregation, prompt id, model, and weights. An organizer `force` option bypasses reuse when a fresh call is desired.

### Stage 3 — Scoring, persistence, and lifecycle

- `calculateCompatibility()` computes explainable 0–100 scores with budget 30%, dates 25%, interests 25%, feasibility 10%, and accommodation 10%. Gemini never supplies final scores; weights are validated to sum to 1 and can be configured through non-secret env vars.
- `generateRecommendationsAction()` re-checks organizer ownership, archived status, and trip lifecycle, verifies collection is complete or explicitly closed, aggregates D1 preferences, calls Gemini, validates output, scores all five destinations, and persists in one Drizzle batch.
- Each run records prompt version/variant/selection, model, request fingerprint, score weights, input/output tokens, latency, attempts, status, error message, and estimated cost in `ai_usage`. Destinations link back with `generation_id`.
- Successful persistence advances `collecting → analyzing → recommendations_ready` or `analyzing → recommendations_ready`; failures record failed usage without changing destinations.
- `setRecommendationAcceptanceAction()` toggles acceptance with organizer/trip scoping; DB triggers require `accepted_at` and `accepted_by` together, and the UI blocks changes on archived, voting, or completed trips.

### Stage 4 — Organizer UI

- Added `/trips/[tripId]/recommendations` with a cached, organizer-scoped `getRecommendationDashboard()` query and preview-safe empty state.
- Added generator, acceptance, and recommendation list components. The list shows score, per-component weights, score rationale, suitability, activities, advantages, disadvantages, accommodation estimates, potential conflicts, and prompt/model metadata.
- Added the Recommendations tab to `TripTabs` and a review link to the trip overview decision card. All cost figures carry estimate language and the UI explains aggregate-only privacy.

### Stage 5 — Verification

| Check | Result |
| --- | --- |
| `npm test` (Node 22.23.5) | 52/52 passing; Gemini mocked for valid, malformed, quota, transient, non-retryable, dedupe, scoring, and persistence cases |
| `npm run typecheck` | passing |
| `npm run lint` | passing |
| `npm run build` | passing; recommendations route generated |
| `npx opennextjs-cloudflare build` | passing; `.open-next/worker.js` generated |
| `npx wrangler deploy --dry-run` | passing; all bindings and `AI_*` vars present, no API key in config |
| `npx drizzle-kit check` | passing with the Phase 6 snapshot/journal |
| `npm run db:migrate:local` | `0003_recommendation_engine.sql` applied (36 commands); re-run is a no-op |

## Phase 7 — Destination comparison and shortlist publishing (complete in code)

### Stage 1 — Publish state and migration

- Extended `trips` with `shortlist_published_at`, `shortlist_published_by`, and `shortlist_version`; extended `destinations` with `published_at` and `manual`.
- Added `migrations/0004_shortlist_publishing.sql` with safe `ALTER TABLE`, two indexes, refreshed timestamp triggers, and guard triggers requiring publish/author pairs and `shortlisted` status for published rows.
- Applied `0004` to local D1 only; remote D1 remains at `0002`. No table was recreated and no remote migration or deploy was run.
- Status semantics: `suggested` = review candidate, `shortlisted` = organizer pick, `rejected` = removed/unsuitable. Participants require both `shortlisted` and non-null `published_at`.

### Stage 2 — Organizer actions and realtime

- Extended `setRecommendationAcceptanceAction()` to shortlist/unshortlist and keep participant-visible rows in sync; added `removeRecommendationAction()`, `restoreRecommendationAction()`, `publishShortlistAction()`, `unpublishShortlistAction()`, and `addManualDestinationAction()`.
- Manual destinations are validated with Zod, scored by `calculateCompatibility()` from aggregate submitted preferences, and stored with `manual = true`, `generation_id = null`, and explicit estimate-only source notes. No Gemini call is made.
- All shortlist mutations use organizer/trip-scoped Drizzle queries and commit D1 batches before best-effort room broadcasts. A Durable Object outage never rolls back committed state.
- Added `shortlist_published` / `shortlist_updated` events with only `{ version, destinationCount, published }`. No destination internals, survey answers, or audit metadata are broadcast.
- Regeneration is blocked while a shortlist is published, preventing a new Gemini run from silently deleting or changing participant-visible destinations.

### Stage 3 — Loaders and authorization

- `requireOrganizerTrip()` now returns publish metadata; `getRecommendationDashboard()` exposes a shortlist summary and `publishedAt` / `manual` per destination.
- Added `getOrganizerComparison()` with a side-by-side projection of budget, activities, feasibility, accommodation, compatibility, advantages, and disadvantages.
- Added `getParticipantShortlist()` and tightened `getParticipantDestinations()` to published, shortlisted rows only. Draft, suggested, rejected, unpublished, and archived content is never returned to participants.

### Stage 4 — UI

- Added `/trips/[tripId]/compare` with responsive side-by-side cards, a Compare tab, estimate-only messaging, publish/update/unpublish controls, and the manual-add form.
- Recommendation cards now show shortlisted/published/manual state and offer shortlist, unshortlist, remove, and restore controls.
- Participant trip pages show only the published shortlist with cost estimates, activities, accommodation, pros/cons, and fit explanation; live shortlist events trigger `router.refresh()`.

### Stage 5 — Verification

| Check | Result |
| --- | --- |
| `npm test` (Node 22.23.5) | 59/59 passing, including manual scoring, comparison projection, publish transitions, removal/restore, and participant access |
| `npm run typecheck` | passing |
| `npm run lint` | passing |
| `npm run build` | passing; compare route generated |
| `npx opennextjs-cloudflare build` | passing; `.open-next/worker.js` generated |
| `npx wrangler deploy --dry-run` | passing; all bindings and `AI_*` vars present, no API key in config |
| `npx drizzle-kit check` | passing with the Phase 7 snapshot/journal |
| `npx drizzle-kit generate` | no schema changes; snapshot matches the triggers-only publish migration |
| `npm run db:migrate:local` | `0004_shortlist_publishing.sql` applied (20 commands); re-run is a no-op |

## Not done / manual follow-up

- No Worker was deployed; `wrangler deploy` is intentionally left as a controlled follow-up.
- The external Supabase project and its data were not touched. Since credentials were placeholders and remote D1 was empty, no live rows were migrated.
- Real password-reset email delivery requires setting `AUTH_EMAIL_WEBHOOK_URL` and optionally `AUTH_EMAIL_WEBHOOK_TOKEN` as Wrangler secrets.
- A production WebSocket smoke test should be run after deployment.
- Phase 5 is complete in code and D1, but no Worker was deployed; `wrangler deploy` remains a controlled follow-up.
- Smoke-test the participant survey and organizer close/reopen controls after deployment.
- Phase 6 is complete in code and local D1 only. Setting the `GEMINI_API_KEY` secret, applying `0003_recommendation_engine.sql` remotely, and deploying are deliberate follow-ups.
- Smoke-test generation, fingerprint reuse, `force`, quota/error handling, and acceptance after the remote schema and secret are in place.
- Phase 7 is complete in code and local D1 only. Apply `0004_shortlist_publishing.sql` remotely before deploying the compare/publishing UI.
- Smoke-test shortlisting, removal/restoration, manual additions, publish/update/unpublish, participant visibility, and live shortlist refresh after deployment.
