# PackVote architecture

Phases 3.5–7 keep the Next.js application intact and move its runtime to Cloudflare Workers with one Worker, one D1 database, and one Durable Object class per trip room. Phase 6 adds server-side Gemini destination generation with deterministic scoring; Phase 7 adds side-by-side comparison, shortlist publishing, and participant-only visibility.

```text
Browser
  │  HTTPS pages / Server Actions
  ▼
Next.js app on Cloudflare Workers (OpenNext + worker.ts)
  │
  ├── DB binding ──────────────► D1 `packvote` (Drizzle ORM)
  │                               ├── users, sessions, reset tokens
  │                               ├── trips, invitations, participants
  │                               └── preferences, destinations, votes, prompts, AI usage
  │
  ├── TRIP_ROOM binding ───────► TripRoom Durable Object (per trip)
  │                               ├── WebSockets + presence
  │                               ├── SQLite event-id ledger
  │                               └── alarm cleanup
  │
  ├── GEMINI_API_KEY secret ───► Google Gemini via @google/genai (server only)
  │                               ├── aggregate-only prompt
  │                               └── validated JSON candidate list
  │
  ├── ASSETS binding ──────────► OpenNext static assets
  └── WORKER_SELF_REFERENCE ──► internal service calls
```

## 1. Runtime and deployment

- `worker.ts` imports the generated `.open-next/worker.js` handler and re-exports `TripRoom`. Wrangler's `main` points at this file, so the app remains a single Worker.
- `open-next.config.ts` uses `defineCloudflareConfig({})`.
- `next.config.ts` calls `initOpenNextCloudflareForDev()` so `next dev` can read Wrangler bindings. Internal Durable Objects cannot be executed in that dev mode; use `npm run preview` or a deployed Worker for WebSockets.
- `wrangler.jsonc` attaches the **existing** D1 database by name and id. No new D1 database or Worker is created.
- Generated binding types live in `cloudflare-env.d.ts`. Optional deploy-time secrets are merged in `cloudflare-env-augment.d.ts`. Rerun `npm run cf-typegen` after changing `wrangler.jsonc`.

## 2. Database layer

- `src/lib/db/schema.ts` defines the D1/SQLite schema with `drizzle-orm/sqlite-core`.
- `src/lib/db/index.ts` creates the Drizzle client from `env.DB`. Drizzle is the only application query layer; no Supabase client remains.
- `migrations/0000_initial.sql` creates all tables, indexes, checks, and foreign keys. `migrations/0001_triggers.sql` adds timestamp, lifecycle, and vote-consistency triggers.
- `migrations/0002_preferences_collection.sql` adds survey submission/closure state with guard triggers. `migrations/0003_recommendation_engine.sql` adds prompt A/B variants, AI usage metadata, recommendation fields, generation links, and acceptance guards without recreating tables. `migrations/0004_shortlist_publishing.sql` adds publish/manual columns, publish indexes, and shortlist-state guards.
- Existing constraints enforce:
  - unique lowercase-normalized emails, session/reset/invite/access token hashes;
  - trip name, budget, date order, status, and JSON-array limits;
  - participant trip/email uniqueness and joined-status consistency;
  - destination score/status bounds;
  - vote rank bounds and per-participant destination/rank uniqueness;
  - cascade deletes from profiles → trips/sessions/tokens → invitations/participants → preferences/votes/destinations.
- Triggers update `updated_at`, reject invalid trip status transitions, block status changes on archived trips, require a participant and destination to belong to the same trip, require publish/author pairs, and reject published destinations that are not `shortlisted`.

## 3. Authentication and authorization

- `src/lib/auth/crypto.ts` implements PBKDF2-SHA256 password hashing and SHA-256 token hashing with constant-time comparison.
- `src/lib/auth/session.ts` reads the opaque cookie, hashes it, and verifies the matching unexpired D1 session. Cookies are HttpOnly and `SameSite=Lax`.
- `src/lib/auth/dal.ts` exposes cached read helpers and `requireUser()` / `requireOrganizerTrip()`. Ownership is checked with `eq(trips.organizerId, user.id)` in Drizzle queries.
- `src/lib/auth/participant.ts` scopes invite access by token hash **and** `tripId`; participant cookies never grant cross-trip access.
- `src/proxy.ts` only performs an optimistic cookie check for redirects; it does not trust the cookie as proof of identity. Every protected server action/page re-verifies against D1.
- Password recovery writes a hashed one-time token. `src/lib/auth/email.ts` posts the reset link to an optional HTTPS webhook; local development logs the link when no webhook is configured.
- `src/app/actions/invitations.ts` creates, revokes, and removes invitations/participants only after `requireOrganizerTrip()`. Creation generates a CSPRNG token, stores its hash in both `invitations.token_hash` and `participants.access_token_hash`, enforces expiry and the trip participant limit, and returns the raw link once.
- A `/join?token=…` link is read inside Suspense and prefilled into `InviteTokenForm`. `joinTripAction()` validates hash, revocation, expiry, trip scope, and participant status before setting the HttpOnly cookie.
- `src/lib/auth/dal.ts` exposes `getTripParticipants()` with derived invitation state (`active`, `expired`, `revoked`, `none`) for organizer status indicators.

### Preference collection

1. `/trip/[tripId]/preferences` first verifies the participant cookie with `requireParticipantContext()` and loads only that participant's own survey row.
2. `src/lib/preferences/validation.mjs` owns option lists, lenient draft validation, strict submission validation, and `FormData` parsing. Zod errors become field-level messages.
3. `savePreferencesAction()` upserts by `participants.id` with Drizzle `onConflictDoUpdate`, writes `status`/`submitted_at`, and revalidates organizer and participant paths. The browser never supplies a participant id.
4. Survey state is draft until submit; DB triggers reject invalid status/submitted-at combinations and block writes once `trips.preferences_closed_at` is set. Reopening clears that field.
5. `getPreferenceDashboard()` is organizer-scoped and returns status counts plus traveler names/status only. Budgets, dates, and answers stay out of the dashboard list and out of room events.

## 4. AI destination recommendations

1. `generateRecommendationsAction()` verifies organizer ownership through `requireOrganizerTrip()` and rejects archived, voting, completed, or draft trips.
2. Generation requires either one submitted survey per joined traveler or `trips.preferences_closed_at`; zero submissions are also rejected. The trip's basic destination/budget/date constraints come from the organizer-owned trip row, not from browser input.
3. `src/lib/ai/aggregate.mjs` reduces submitted surveys to aggregate budget ranges, date months, sorted interest/option counts, and constraint counts. No names, emails, participant ids, individual values, or free-text answers enter the prompt or `ai_usage`.
4. `src/lib/ai/prompts.ts` seeds versioned prompts in D1, selects a weighted A/B variant via `stableBucket(tripId, promptName, weights)`, supports explicit env overrides, and validates that all template placeholders are supplied.
5. The prompt and a strict JSON Schema derived from Zod are sent to Gemini through `src/lib/ai/client.ts` and `runGeneration()`. The SDK's own retries are disabled; bounded retries with bounded backoff, quota/rate-limit classification, timeout, and error classification live in application code.
6. `src/lib/ai/response.mjs` validates the model response before any write. Invalid JSON, wrong counts, unknown accommodation/interest values, or non-finite costs fail closed as `AiResponseError`.
7. `src/lib/ai/scoring.mjs` deterministically computes 0–100 compatibility from budget 30%, dates 25%, interests 25%, feasibility 10%, and accommodation 10%. The breakdown and explanation are persisted with each destination; Gemini never supplies the final score.
8. A stable fingerprint of `{ aggregation.fingerprint, promptId, model, weights }` enables reuse of a successful run. `force=true` bypasses reuse when the organizer explicitly asks for a new call.
9. Destination writes, status transitions, and the usage row are persisted in one Drizzle batch. On failure, only a failed `ai_usage` row is written and the existing shortlist is left untouched.
10. `setRecommendationAcceptanceAction()` toggles shortlist state with trip scoping; triggers require `accepted_at` and `accepted_by` together, and the UI disables changes on archived, voting, or completed trips.
11. `generateRecommendationsAction()` refuses to regenerate while `trips.shortlist_published_at` is set, so a fresh AI run cannot silently remove or mutate participant-visible destinations. The organizer must unpublish first.

Non-secret model, prompt, retry, weight, and token-rate settings are Wrangler vars. `GEMINI_API_KEY` is a server-only secret read from the Worker environment; it is never sent to the browser or written to D1.

## 5. Shortlist publishing and participant visibility

1. `/trips/[tripId]/compare` uses `getOrganizerComparison()` to project non-rejected destinations into `ComparisonRow` DTOs with budget, activities, feasibility, accommodation, compatibility, advantages, and disadvantages.
2. `destinations.status` is `suggested` for review candidates, `shortlisted` for organizer picks, and `rejected` for removed candidates. Removal clears `published_at` before the status changes; restore returns the row to private review.
3. Organizer actions shortlist/unshortlist, remove/restore, publish/update, unpublish, and manually add destinations. Every action re-checks the organizer cookie, trip ownership, archive state, and lifecycle before writing.
4. Manual additions pass Zod validation through `src/lib/shortlist/validation.mjs`, are shaped by `toManualCandidate()`, and use `calculateCompatibility()` with aggregate submitted preferences. They are deterministic, marked `manual = true`, and never call Gemini or claim live pricing.
5. `publishShortlistAction()` commits one Drizzle batch: clear all `published_at`, set `published_at` on shortlisted rows, and update trip publish metadata/version. Live edits bump `shortlist_version` and keep `published_at` consistent.
6. `src/lib/shortlist/state.mjs` owns pure publish transitions; `shortlistEventPayload()` emits only `{ version, destinationCount, published }`.
7. `getParticipantShortlist()` verifies the participant cookie and returns null unless the trip is published and not archived. Its query requires `status = shortlisted` and `published_at IS NOT NULL`; `toParticipantDestination()` drops audit/generation/acceptance fields.
8. Participant pages render published cards and call `router.refresh()` when `shortlist_published` or `shortlist_updated` arrives. Realtime never grants access by itself; every refresh re-reads D1 with participant scoping.

## 6. Realtime flow

1. A client opens `/api/trips/[tripId]/room`.
2. `src/app/api/trips/[tripId]/room/route.ts` verifies either:
   - a D1 organizer session for that trip, or
   - a participant cookie whose hashed token belongs to a `joined` participant on that trip.
3. The route deletes any client-supplied `x-packvote-*` identity headers and sets trusted values from the verified identity.
4. It calls `TRIP_ROOM.getByName(tripId).fetch(...)` with the WebSocket upgrade.
5. `TripRoom` validates the headers and path, stores the trip id in DO SQLite, accepts the socket with tags `[tripId, role]`, and registers in-memory presence.
6. `src/lib/realtime/trip-room.ts` publishes typed events (`preferences_progress`, `preferences_closed`, `preferences_reopened`, `vote_cast`, `voting_closed`, `destination_selected`, `shortlist_published`, `shortlist_updated`, `participant_joined`, `participant_left`) with unique ids. The DO ignores duplicate ids and broadcasts to all sockets in that room.
7. Preference progress carries only `{ submitted, total, pending }`; shortlist events carry only `{ version, destinationCount, published }`. Private survey answers and destination internals are never serialized into room events.
8. `src/hooks/use-trip-room.ts` maintains connection status, presence, last event, keepalive pings, and exponential-backoff reconnection. Mounted components can pass an event callback for live count/closure updates.

### Persistence ordering

Permanent state is written to D1 before any success broadcast. For example, `changeTripStatusAction` updates the trip, awaits `.returning(...)`, then calls `notifyVotingClosed(tripId)`; `joinTripAction()` updates the participant before `notifyParticipantJoined()`; revoke/remove publish `participant_left` after their D1 writes; `savePreferencesAction()` computes aggregate progress only after a successful preference upsert; and every shortlist action awaits its Drizzle batch before `broadcastShortlistChange()`. If D1 fails, no DO event is sent. Realtime failures are swallowed because the room is advisory, and the event id protects against duplicate broadcasts from retried actions.

## 7. Key files

| Area | Files |
| --- | --- |
| Worker/config | `worker.ts`, `wrangler.jsonc`, `open-next.config.ts`, `next.config.ts`, `cloudflare-env.d.ts`, `cloudflare-env-augment.d.ts` |
| Database | `src/lib/db/schema.ts`, `src/lib/db/index.ts`, `migrations/*`, `drizzle.config.ts` |
| Auth | `src/lib/auth/*`, `src/app/actions/auth.ts`, `src/app/actions/participant.ts`, `src/proxy.ts` |
| Invitations | `src/app/actions/invitations.ts`, `src/lib/invitations/validation.ts`, `src/components/dashboard/invitation-manager.tsx`, `src/components/dashboard/participant-list.tsx`, `src/components/dashboard/share-invitation-button.tsx` |
| Preferences | `src/app/actions/preferences.ts`, `src/lib/preferences/*`, `src/components/participant/preference-survey.tsx`, `src/components/dashboard/preference-progress.tsx`, `src/components/dashboard/preference-collection-controls.tsx`, `migrations/0002_preferences_collection.sql` |
| AI recommendations | `src/app/actions/recommendations.ts`, `src/lib/ai/*`, `src/components/dashboard/recommendation-*.tsx`, `src/app/(dashboard)/trips/[tripId]/recommendations/page.tsx`, `migrations/0003_recommendation_engine.sql` |
| Shortlist publishing | `src/lib/shortlist/*`, `src/components/dashboard/destination-comparison.tsx`, `src/components/dashboard/manual-destination-form.tsx`, `src/components/dashboard/shortlist-publisher.tsx`, `src/app/(dashboard)/trips/[tripId]/compare/page.tsx`, `src/components/participant/published-shortlist.tsx`, `migrations/0004_shortlist_publishing.sql` |
| Organizer | `src/lib/auth/dal.ts`, `src/app/actions/trips.ts`, `src/lib/trips/*` |
| Realtime | `src/durable-objects/trip-room.ts`, `src/lib/realtime/*`, `src/app/api/trips/[tripId]/room/route.ts`, `src/hooks/use-trip-room.ts` |
| Tests/docs | `tests/*.test.mjs`, `README.md`, `CLOUDFLARE.md`, `PROJECT_PROGRESS.md` |

## 8. Security boundaries

- No browser code receives database credentials or service-role keys.
- Client-supplied roles and user ids are ignored; identity comes only from verified D1 sessions or participant tokens.
- Participant and organizer capabilities are scoped to one trip before the DO connection is accepted.
- Realtime state is advisory: presence and event messages never replace D1 reads as the source of truth.
- Preference broadcasts contain aggregate counts only; budgets, dates, and individual answers are never sent to other participants.
- Gemini receives only aggregate counts/ranges/months; no names, emails, participant ids, individual budgets/dates, or free-text answers leave D1.
- `GEMINI_API_KEY` is read only in server-only modules and is absent from `wrangler.jsonc`, `NEXT_PUBLIC_*`, D1, and room events.
- Gemini output is untrusted data: it is validated with Zod and never supplies authorization decisions or final compatibility scores.
- Participant reads require an authorized trip cookie, a published trip, and published shortlisted rows; realtime refresh does not bypass D1 authorization.
- Shortlist events contain aggregate state only, and every cost/accommodation figure is labelled an estimate rather than live availability or pricing.
- All writes are validated with Zod and re-checked in Drizzle queries before persistence.
