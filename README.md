# PackVote

PackVote is a group trip planning app that brings destination ideas, private preferences, and ranked-choice votes into one calm workspace. This branch contains the Phase 1 UI foundation, Phase 2 auth/authorization, Phase 3 trip management, Phase 3.5 Cloudflare migration, Phase 4 invitations, Phase 5 preference collection, Phase 6 Gemini-powered destination recommendations, and Phase 7 destination comparison and shortlist publishing. D1 is the primary database, Drizzle is the query layer, and Durable Objects power trip-scoped realtime updates.

## Stack

- Next.js 16.4.6 App Router, React 19.3, TypeScript
- Tailwind CSS 4.3 with shadcn v4 / Base UI (`base-nova`)
- Cloudflare Workers via `@opennextjs/cloudflare`, with a custom `worker.ts` so the app remains a single Worker
- Cloudflare D1 with Drizzle ORM as the only application query layer
- `TripRoom` Durable Object for WebSockets, presence, and event deduplication
- Google Gemini via the official `@google/genai` SDK, called only from Worker/server code
- Zod for request, response, and preference validation; deterministic application scoring
- Node.js 22.12+ for Wrangler, D1 migrations, and OpenNext builds

## Quick start

```bash
npm install
cp .env.example .env.local
# Optional for Wrangler preview/dev secrets:
cp .dev.vars.example .dev.vars
# Add your own GEMINI_API_KEY to .env.local (next dev) or .dev.vars (preview).
npm run db:migrate:local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The preview routes are intentionally available without an account: `/trips/preview`, `/trip/preview`, and their nested pages. Auth and organizer routes use real D1 data.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXTJS_ENV` | Yes | Set to `development` for local `next dev`; OpenNext reads it from `.env` / `.dev.vars`. |
| `NEXT_PUBLIC_SITE_URL` | Yes | Absolute base URL used to build password-reset links. Defaults to `http://localhost:3000`. |
| `AUTH_EMAIL_WEBHOOK_URL` | No | HTTPS webhook that receives password-reset email payloads. If unset, local development logs the reset link; production does not send mail. |
| `AUTH_EMAIL_WEBHOOK_TOKEN` | No | Bearer token for the email webhook. Set with `wrangler secret put AUTH_EMAIL_WEBHOOK_TOKEN` in production. |
| `GEMINI_API_KEY` | For recommendations | Gemini API key. Server-only secret; never use a `NEXT_PUBLIC_*` name or commit a real value. |
| `AI_MODEL` | No | Gemini model id. Defaults to `gemini-2.5-flash`. |
| `AI_PROMPT_NAME` | No | Prompt registry key; defaults to `destination_recommendations`. |
| `AI_PROMPT_VERSION` / `AI_PROMPT_VARIANT` | No | Optional explicit prompt selection for tests or rollouts. |
| `AI_MAX_ATTEMPTS` / `AI_TEMPERATURE` / `AI_MAX_OUTPUT_TOKENS` / `AI_REQUEST_TIMEOUT_MS` | No | Bounded retry, sampling, output, and timeout settings. |
| `AI_WEIGHT_BUDGET` / `AI_WEIGHT_DATE` / `AI_WEIGHT_INTEREST` / `AI_WEIGHT_FEASIBILITY` / `AI_WEIGHT_ACCOMMODATION` | No | Deterministic scoring weights. Must sum to `1`. |
| `AI_COST_PER_MILLION_INPUT_TOKENS` / `AI_COST_PER_MILLION_OUTPUT_TOKENS` | No | Optional token rates for usage accounting; default to `0` when rates are not supplied. |

D1 and Durable Object credentials are **bindings**, not environment variables. The non-secret AI settings above live in `wrangler.jsonc`; `GEMINI_API_KEY` is a Wrangler secret/local-only value. See [CLOUDFLARE.md](./CLOUDFLARE.md) for the full Wrangler configuration and deployment procedure. Never put a service-role key, database credential, or API key in `NEXT_PUBLIC_*` or any committed file.

## Database and auth

- The existing D1 database `packvote` (`f0888140-f9e0-4cdf-9d92-5add8259aaf8`) is reused; no second database was created.
- Schema and migrations live in `src/lib/db/schema.ts`, `migrations/0000_initial.sql`, `migrations/0001_triggers.sql`, `migrations/0002_preferences_collection.sql`, `migrations/0003_recommendation_engine.sql`, and `migrations/0004_shortlist_publishing.sql`.
- Passwords use PBKDF2-SHA256 with a per-user random salt. Session and invite tokens are opaque random values; only their SHA-256 hashes are stored.
- Sessions are D1-backed and verified on every protected request. The browser receives only an HttpOnly, `SameSite=Lax` cookie.
- Signup currently auto-verifies email. Password recovery writes a one-time hashed reset token and, when configured, sends the link through an HTTPS webhook.

## Invitations

- Each trip page can issue a single-use invitation with a 1, 7, or 30-day expiry.
- Tokens come from `crypto.getRandomValues`; D1 stores only their SHA-256 hash.
- The organizer sees the raw `/join?token=…` link once and can copy it, use the Web Share API, or open WhatsApp.
- Revoking an invitation invalidates the link and any linked participant session; removing a participant also revokes its invitation and cascades related records.
- The join page prefills the token from the query string and exchanges it for an HttpOnly, trip-scoped participant cookie. No account is required.
- No new migration was needed for Phase 4; the existing `invitations` and `participants` tables already had the required hashes, constraints, expiry, and status columns.

## Preference collection

- Participants get a five-step survey at `/trip/[tripId]/preferences` for name, budget per person, availability dates, destinations/regions, interests, accommodation, food, transportation, special requirements, and comments.
- Drafts may be incomplete and can be saved at any time; submission validates all core answers, budget range, date format/order, and allowed options.
- Submitted answers remain editable until the organizer closes collection. Closed surveys show a locked state and a confirmation when already submitted.
- Organizers see submitted/pending travelers and live aggregate progress at `/trips/[tripId]/preferences`, plus close/reopen controls.
- Migration `0002_preferences_collection.sql` adds collection state and submission fields through `ALTER TABLE` plus guard triggers; D1 is the source of truth and Drizzle remains the only query layer.
- Room events carry only `{ submitted, total, pending }` counts for progress and simple close/reopen notices. Budgets, dates, and individual answers are never broadcast.

## AI destination recommendations

- Organizers generate a five-destination shortlist at `/trips/[tripId]/recommendations` once every joined traveler has submitted, or after explicitly closing collection.
- Only aggregate budgets, shared date windows/months, interests, destination ideas, accommodation/food/transport counts, and constraint counts are sent to Gemini. Names, emails, participant ids, individual answers, and free-text comments are never sent or broadcast.
- The prompt registry in `src/lib/ai/prompts.ts` seeds versioned prompt rows into D1 and supports weighted A/B variants plus non-secret env overrides. The stable prompt id, model, weights, and aggregate fingerprint form a request fingerprint so identical runs are reused until data or config changes; `force` bypasses reuse.
- `src/lib/ai/client.ts` uses the official `@google/genai` SDK from server code with SDK retries disabled. `src/lib/ai/generate.mjs` applies bounded retries with bounded backoff, quota/rate-limit classification, timeouts, and clear transient/non-retryable errors.
- Gemini output must satisfy a strict Zod schema converted to a JSON Schema for `responseJsonSchema`. Invalid JSON or schema drift is rejected before persistence.
- Compatibility scores are computed deterministically in `src/lib/ai/scoring.mjs` using budget 30%, dates 25%, interests 25%, feasibility 10%, and accommodation 10%. Gemini never supplies final scores; every score includes an explainable breakdown.
- Migration `0003_recommendation_engine.sql` adds prompt variants, richer AI usage metadata, destination recommendation fields, generation links, acceptance state, and guard triggers without recreating existing tables.
- Each run records prompt version/variant/selection, model, input/output tokens, latency, attempts, status, error message, and estimated cost in `ai_usage`; generated destinations link back to that row via `generation_id`.
- Cost figures are clearly labelled estimates, not live prices. Token rates default to zero when not configured.
- Organizers can shortlist or unshortlist a suggested destination. Changes are blocked on archived trips and once the trip reaches `voting` or `completed`.

## Shortlist comparison and publishing

- Organizers compare destinations side by side at `/trips/[tripId]/compare`: estimated per-person budget, activities, travel feasibility, accommodation, group compatibility, advantages, and disadvantages.
- Organizers can shortlist, unshortlist, remove as unsuitable, restore, manually add destinations, and publish or update the final shortlist. Removed destinations stay in D1 for audit but leave comparison and participant views.
- Manually added destinations use the same deterministic `calculateCompatibility()` scorer with aggregate submitted preferences. They do **not** call Gemini and are marked `manual = true`.
- `destinations.status` uses `suggested` for review candidates, `shortlisted` for organizer picks, and `rejected` for removed candidates. A destination is visible to participants only when it is both `shortlisted` and has `published_at`.
- Trip publish state lives in `trips.shortlist_published_at`, `shortlist_published_by`, and `shortlist_version`. Editing a live shortlist bumps the version and keeps participants in sync.
- Migration `0004_shortlist_publishing.sql` adds publish/manual columns, indexes, and guard triggers with safe `ALTER TABLE`; it never recreates tables.
- Regeneration is blocked while a shortlist is published so a new Gemini run cannot silently remove or mutate participant-visible destinations. Unpublish first, then regenerate.
- Participants receive `shortlist_published` and `shortlist_updated` room events with aggregate payloads `{ version, destinationCount, published }`; individual answers and destination internals are never broadcast.

## Realtime

- One `TripRoom` Durable Object exists per trip via `TRIP_ROOM.getByName(tripId)`.
- The WebSocket route first verifies a D1 organizer session or a trip-scoped participant cookie, then forwards trusted identity headers to the room.
- D1 is the source of truth. Permanent mutations are committed first; realtime events are published only afterward.
- The room keeps live sockets and in-memory presence, uses a SQLite event ledger for deduplication, pings clients, and runs an alarm to sweep stale presence.
- Preference events are `preferences_progress`, `preferences_closed`, and `preferences_reopened`; shortlist events are `shortlist_published` and `shortlist_updated`. All contain aggregate state only, never private answers.
- The client hook reconnects with exponential backoff and can hand events to mounted components through a callback.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Next.js dev with OpenNext Cloudflare bindings. |
| `npm run build` | Production Next.js build. |
| `npm run preview` | OpenNext build plus local Worker preview. |
| `npm run deploy` | OpenNext build and Wrangler deploy. |
| `npm run typecheck` | TypeScript check. |
| `npm run lint` | ESLint. |
| `npm test` | Node test suite: D1 migrations/constraints/triggers, auth/security, invitations, preferences, mocked Gemini generation/retries/scoring/persistence, shortlist publishing/comparison/participant access, Drizzle usage, Worker/DO config, and client reconnection. |
| `npm run cf-typegen` | Regenerate `cloudflare-env.d.ts` from `wrangler.jsonc`. |
| `npm run db:migrate:local` | Apply migrations to local D1. |
| `npm run db:migrate:remote` | Apply migrations to the existing remote D1. |

## Verification status

Verified under Node.js 22.23.5:

- `npm test` — 59/59 passing, including mocked Gemini calls, shortlist publishing/editing/removal/comparison, and participant access (no live API requests).
- `npm run typecheck` — passing.
- `npm run lint` — passing.
- `npm run build` — passing; `/trips/[tripId]/recommendations` and `/trips/[tripId]/compare` are included in the route table.
- `npx opennextjs-cloudflare build` — passing; `.open-next/worker.js` generated.
- `npx wrangler deploy --dry-run` — passing; bindings shown for `TRIP_ROOM`, `DB`, `WORKER_SELF_REFERENCE`, `ASSETS`, and all `AI_*` vars. `GEMINI_API_KEY` is not in the config.
- Local D1 migrations applied through `0004_shortlist_publishing.sql`; a second run reports no work. Local verification found 13 `sqlite_master` tables (12 app/migration tables plus `sqlite_sequence`), 32 named indexes, and 21 triggers.
- Remote D1 remains at Phase 5 (`0002_preferences_collection.sql`); migrations `0003` and `0004` were intentionally **not** applied remotely.
- `npx drizzle-kit check` — passing with the Phase 7 snapshot and journal entry.

`next dev` warns that an internal Durable Object binding cannot be exercised in that dev mode. This is expected for the custom Worker setup; use `npm run preview` or a deployed Worker to exercise WebSockets. See [CLOUDFLARE.md](./CLOUDFLARE.md).

## Manual follow-up

- The external Supabase project and any data in it were not touched. The credentials in this repository were placeholders and the target D1 database was empty, so no live rows were migrated.
- If real Supabase data is later supplied, export it and transform/import it into D1 before cutover. Do not create a second D1 database or Worker.
- Set production secrets (`AUTH_EMAIL_WEBHOOK_URL`, `AUTH_EMAIL_WEBHOOK_TOKEN`, and `GEMINI_API_KEY`) with Wrangler before deploying.
- Apply `0003_recommendation_engine.sql` and `0004_shortlist_publishing.sql` to remote D1 in a controlled window before deploying the recommendation and publishing UI; no remote migration was run as part of Phase 6 or 7.
- Smoke-test the participant survey, save/submit/edit flows, organizer close/reopen controls, recommendation generation/dedupe/force, shortlisting/removal/manual additions, publishing/updates, and participant access after deployment.
