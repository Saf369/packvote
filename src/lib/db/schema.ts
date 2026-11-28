import { sql } from "drizzle-orm";
import { check, index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const isoNow = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

export const profiles = sqliteTable(
  "profiles",
  {
    id: text("id").primaryKey(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    avatarUrl: text("avatar_url"),
    emailVerifiedAt: text("email_verified_at"),
    createdAt: text("created_at").notNull().default(isoNow),
    updatedAt: text("updated_at").notNull().default(isoNow),
  },
  (table) => [
    uniqueIndex("profiles_email_unique").on(table.email),
    check("profiles_full_name_length", sql`length(trim(${table.fullName})) between 1 and 120`),
    check("profiles_email_length", sql`length(trim(${table.email})) between 1 and 320`),
  ],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull().default(isoNow),
    lastSeenAt: text("last_seen_at").notNull().default(isoNow),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_unique").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

export const passwordResetTokens = sqliteTable(
  "password_reset_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
    usedAt: text("used_at"),
    createdAt: text("created_at").notNull().default(isoNow),
  },
  (table) => [
    uniqueIndex("password_reset_tokens_hash_unique").on(table.tokenHash),
    index("password_reset_tokens_user_id_idx").on(table.userId),
  ],
);

export const trips = sqliteTable(
  "trips",
  {
    id: text("id").primaryKey(),
    organizerId: text("organizer_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    startingLocation: text("starting_location").notNull().default(""),
    budgetMin: real("budget_min").notNull().default(0),
    budgetMax: real("budget_max").notNull().default(0),
    startDate: text("start_date"),
    endDate: text("end_date"),
    participantLimit: integer("participant_limit").notNull().default(10),
    preferredDestinations: text("preferred_destinations", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    additionalRequirements: text("additional_requirements").notNull().default(""),
    status: text("status").notNull().default("draft"),
    archivedAt: text("archived_at"),
    preferencesClosedAt: text("preferences_closed_at"),
    shortlistPublishedAt: text("shortlist_published_at"),
    shortlistPublishedBy: text("shortlist_published_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    shortlistVersion: integer("shortlist_version").notNull().default(0),
    createdAt: text("created_at").notNull().default(isoNow),
    updatedAt: text("updated_at").notNull().default(isoNow),
  },
  (table) => [
    index("trips_organizer_id_idx").on(table.organizerId),
    index("trips_status_idx").on(table.status),
    index("trips_archived_at_idx").on(table.archivedAt),
    index("trips_shortlist_published_idx").on(table.shortlistPublishedAt),
    check("trips_name_length", sql`length(trim(${table.name})) between 1 and 160`),
    check("trips_budget_min", sql`${table.budgetMin} >= 0`),
    check("trips_budget_max", sql`${table.budgetMax} >= ${table.budgetMin}`),
    check("trips_participant_limit", sql`${table.participantLimit} between 1 and 200`),
    check(
      "trips_status_valid",
      sql`${table.status} in ('draft', 'collecting', 'analyzing', 'recommendations_ready', 'voting', 'completed', 'cancelled')`,
    ),
    check(
      "trips_date_order",
      sql`(${table.startDate} is null and ${table.endDate} is null) or ${table.endDate} >= ${table.startDate}`,
    ),
    check("trips_preferred_destinations_json", sql`json_valid(${table.preferredDestinations})`),
    check(
      "trips_preferred_destinations_limit",
      sql`json_array_length(${table.preferredDestinations}) <= 20`,
    ),
    check(
      "trips_preferences_closed_at",
      sql`${table.preferencesClosedAt} is null or length(${table.preferencesClosedAt}) between 20 and 40`,
    ),
  ],
);

export const invitations = sqliteTable(
  "invitations",
  {
    id: text("id").primaryKey(),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
    revokedAt: text("revoked_at"),
    createdAt: text("created_at").notNull().default(isoNow),
  },
  (table) => [
    uniqueIndex("invitations_token_hash_unique").on(table.tokenHash),
    index("invitations_trip_id_idx").on(table.tripId),
    index("invitations_expires_at_idx").on(table.expiresAt),
    check("invitations_token_hash_length", sql`length(${table.tokenHash}) = 64`),
    check("invitations_expiry", sql`${table.expiresAt} > ${table.createdAt}`),
  ],
);

export const participants = sqliteTable(
  "participants",
  {
    id: text("id").primaryKey(),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email"),
    accessTokenHash: text("access_token_hash").notNull(),
    status: text("status").notNull().default("invited"),
    joinedAt: text("joined_at"),
  },
  (table) => [
    uniqueIndex("participants_access_token_hash_unique").on(table.accessTokenHash),
    uniqueIndex("participants_trip_email_unique").on(table.tripId, table.email),
    index("participants_trip_id_idx").on(table.tripId),
    index("participants_status_idx").on(table.status),
    check("participants_name_length", sql`length(trim(${table.name})) between 1 and 120`),
    check("participants_token_hash_length", sql`length(${table.accessTokenHash}) = 64`),
    check(
      "participants_status_valid",
      sql`${table.status} in ('invited', 'joined', 'declined')`,
    ),
    check(
      "participants_joined_at",
      sql`(${table.status} = 'joined' and ${table.joinedAt} is not null) or (${table.status} <> 'joined' and ${table.joinedAt} is null)`,
    ),
  ],
);

export const preferences = sqliteTable(
  "preferences",
  {
    id: text("id").primaryKey(),
    participantId: text("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    budget: real("budget").notNull().default(0),
    availableFrom: text("available_from"),
    availableTo: text("available_to"),
    preferredDestinations: text("preferred_destinations", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    interests: text("interests", { mode: "json" }).$type<string[]>().notNull().default([]),
    accommodationPreferences: text("accommodation_preferences", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    foodPreferences: text("food_preferences", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    transportationPreferences: text("transportation_preferences", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    additionalRequirements: text("additional_requirements").notNull().default(""),
    specialRequirements: text("special_requirements").notNull().default(""),
    additionalComments: text("additional_comments").notNull().default(""),
    status: text("status").notNull().default("draft"),
    submittedAt: text("submitted_at"),
    updatedAt: text("updated_at").notNull().default(isoNow),
  },
  (table) => [
    uniqueIndex("preferences_participant_id_unique").on(table.participantId),
    index("preferences_status_idx").on(table.status),
    check("preferences_budget", sql`${table.budget} >= 0`),
    check(
      "preferences_date_order",
      sql`(${table.availableFrom} is null and ${table.availableTo} is null) or ${table.availableTo} >= ${table.availableFrom}`,
    ),
    check("preferences_destinations_json", sql`json_valid(${table.preferredDestinations})`),
    check("preferences_interests_json", sql`json_valid(${table.interests})`),
    check(
      "preferences_accommodation_json",
      sql`json_valid(${table.accommodationPreferences})`,
    ),
    check("preferences_food_json", sql`json_valid(${table.foodPreferences})`),
    check(
      "preferences_transportation_json",
      sql`json_valid(${table.transportationPreferences})`,
    ),
    check(
      "preferences_array_limits",
      sql`json_array_length(${table.preferredDestinations}) <= 30 and json_array_length(${table.interests}) <= 30 and json_array_length(${table.accommodationPreferences}) <= 30 and json_array_length(${table.foodPreferences}) <= 30 and json_array_length(${table.transportationPreferences}) <= 30`,
    ),
    check(
      "preferences_text_limits",
      sql`length(${table.additionalRequirements}) <= 2000 and length(${table.specialRequirements}) <= 2000 and length(${table.additionalComments}) <= 2000`,
    ),
    check(
      "preferences_status_valid",
      sql`${table.status} in ('draft', 'submitted')`,
    ),
    check(
      "preferences_submitted_state",
      sql`(${table.status} = 'submitted' and ${table.submittedAt} is not null) or (${table.status} = 'draft' and ${table.submittedAt} is null)`,
    ),
  ],
);

export const destinations = sqliteTable(
  "destinations",
  {
    id: text("id").primaryKey(),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    region: text("region").notNull().default(""),
    country: text("country").notNull().default(""),
    description: text("description").notNull().default(""),
    estimatedBudget: real("estimated_budget").notNull().default(0),
    compatibilityScore: real("compatibility_score").notNull().default(0),
    activities: text("activities", { mode: "json" }).$type<string[]>().notNull().default([]),
    accommodationOptions: text("accommodation_options", { mode: "json" })
      .$type<Array<{ type: string; estimatedNightlyCost: number }>>()
      .notNull()
      .default([]),
    pros: text("pros", { mode: "json" }).$type<string[]>().notNull().default([]),
    cons: text("cons", { mode: "json" }).$type<string[]>().notNull().default([]),
    sourceNotes: text("source_notes").notNull().default(""),
    suitabilityExplanation: text("suitability_explanation").notNull().default(""),
    scoreBreakdown: text("score_breakdown", { mode: "json" })
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    potentialConflicts: text("potential_conflicts", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    generationId: text("generation_id").references(() => aiUsage.id, {
      onDelete: "set null",
    }),
    acceptedAt: text("accepted_at"),
    acceptedBy: text("accepted_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    publishedAt: text("published_at"),
    manual: integer("manual", { mode: "boolean" }).notNull().default(false),
    status: text("status").notNull().default("suggested"),
    createdAt: text("created_at").notNull().default(isoNow),
    updatedAt: text("updated_at").notNull().default(isoNow),
  },
  (table) => [
    index("destinations_trip_id_idx").on(table.tripId),
    index("destinations_trip_status_idx").on(table.tripId, table.status),
    index("destinations_generation_id_idx").on(table.generationId),
    index("destinations_published_idx").on(table.tripId, table.publishedAt),
    check("destinations_name_length", sql`length(trim(${table.name})) between 1 and 160`),
    check("destinations_region_length", sql`length(${table.region}) <= 120`),
    check("destinations_country_length", sql`length(${table.country}) <= 120`),
    check("destinations_budget", sql`${table.estimatedBudget} >= 0`),
    check(
      "destinations_compatibility_score",
      sql`${table.compatibilityScore} between 0 and 100`,
    ),
    check(
      "destinations_status_valid",
      sql`${table.status} in ('suggested', 'shortlisted', 'selected', 'rejected')`,
    ),
    check(
      "destinations_array_limits",
      sql`json_array_length(${table.activities}) <= 50 and json_array_length(${table.pros}) <= 30 and json_array_length(${table.cons}) <= 30 and json_array_length(${table.accommodationOptions}) <= 4 and json_array_length(${table.potentialConflicts}) <= 10`,
    ),
    check(
      "destinations_json_valid",
      sql`json_valid(${table.accommodationOptions}) and json_valid(${table.scoreBreakdown}) and json_valid(${table.potentialConflicts})`,
    ),
    check(
      "destinations_acceptance_state",
      sql`(${table.acceptedAt} is null and ${table.acceptedBy} is null) or (${table.acceptedAt} is not null and ${table.acceptedBy} is not null)`,
    ),
    check(
      "destinations_accepted_at",
      sql`${table.acceptedAt} is null or length(${table.acceptedAt}) between 20 and 40`,
    ),
  ],
);

export const votes = sqliteTable(
  "votes",
  {
    id: text("id").primaryKey(),
    participantId: text("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    destinationId: text("destination_id")
      .notNull()
      .references(() => destinations.id, { onDelete: "cascade" }),
    rank: integer("rank").notNull(),
    createdAt: text("created_at").notNull().default(isoNow),
  },
  (table) => [
    uniqueIndex("votes_participant_destination_unique").on(table.participantId, table.destinationId),
    uniqueIndex("votes_participant_rank_unique").on(table.participantId, table.rank),
    index("votes_participant_id_idx").on(table.participantId),
    index("votes_destination_id_idx").on(table.destinationId),
    check("votes_rank_range", sql`${table.rank} between 1 and 100`),
  ],
);

export const prompts = sqliteTable(
  "prompts",
  {
    id: text("id").primaryKey(),
    promptName: text("prompt_name").notNull(),
    version: integer("version").notNull(),
    variant: text("variant").notNull().default("control"),
    promptTemplate: text("prompt_template").notNull(),
    trafficWeight: integer("traffic_weight").notNull().default(100),
    active: integer("active", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull().default(isoNow),
  },
  (table) => [
    uniqueIndex("prompts_name_version_variant_unique").on(
      table.promptName,
      table.version,
      table.variant,
    ),
    index("prompts_active_idx").on(table.active),
    check("prompts_name_length", sql`length(trim(${table.promptName})) between 1 and 120`),
    check("prompts_variant_length", sql`length(trim(${table.variant})) between 1 and 60`),
    check("prompts_template_length", sql`length(trim(${table.promptTemplate})) > 0`),
    check("prompts_version", sql`${table.version} > 0`),
    check("prompts_traffic_weight", sql`${table.trafficWeight} between 0 and 100`),
  ],
);

export const aiUsage = sqliteTable(
  "ai_usage",
  {
    id: text("id").primaryKey(),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    promptName: text("prompt_name").notNull().default("destination_recommendations"),
    promptVersion: integer("prompt_version").notNull(),
    abVariant: text("ab_variant").notNull().default("control"),
    promptSelection: text("prompt_selection").notNull().default("default"),
    requestFingerprint: text("request_fingerprint"),
    scoreWeights: text("score_weights", { mode: "json" })
      .$type<Record<string, number>>()
      .notNull()
      .default({}),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    estimatedCost: real("estimated_cost").notNull().default(0),
    latencyMs: integer("latency_ms").notNull().default(0),
    attempts: integer("attempts").notNull().default(1),
    status: text("status").notNull().default("pending"),
    errorMessage: text("error_message"),
    createdAt: text("created_at").notNull().default(isoNow),
  },
  (table) => [
    index("ai_usage_trip_created_idx").on(table.tripId, table.createdAt),
    index("ai_usage_status_idx").on(table.status),
    index("ai_usage_fingerprint_idx").on(
      table.tripId,
      table.requestFingerprint,
      table.status,
    ),
    check("ai_usage_provider_length", sql`length(trim(${table.provider})) between 1 and 80`),
    check("ai_usage_model_length", sql`length(trim(${table.model})) between 1 and 120`),
    check("ai_usage_prompt_name_length", sql`length(trim(${table.promptName})) between 1 and 120`),
    check("ai_usage_ab_variant_length", sql`length(trim(${table.abVariant})) between 1 and 60`),
    check(
      "ai_usage_prompt_selection",
      sql`${table.promptSelection} in ('default', 'env_override', 'explicit_version')`,
    ),
    check("ai_usage_prompt_version", sql`${table.promptVersion} > 0`),
    check("ai_usage_input_tokens", sql`${table.inputTokens} >= 0`),
    check("ai_usage_output_tokens", sql`${table.outputTokens} >= 0`),
    check("ai_usage_estimated_cost", sql`${table.estimatedCost} >= 0`),
    check("ai_usage_latency_ms", sql`${table.latencyMs} >= 0`),
    check("ai_usage_attempts", sql`${table.attempts} between 1 and 5`),
    check("ai_usage_score_weights_json", sql`json_valid(${table.scoreWeights})`),
    check(
      "ai_usage_status_valid",
      sql`${table.status} in ('pending', 'success', 'failed')`,
    ),
    check(
      "ai_usage_error_message",
      sql`(${table.status} = 'failed' and ${table.errorMessage} is not null) or (${table.status} <> 'failed' and ${table.errorMessage} is null)`,
    ),
  ],
);

export const schema = {
  profiles,
  sessions,
  passwordResetTokens,
  trips,
  invitations,
  participants,
  preferences,
  destinations,
  votes,
  prompts,
  aiUsage,
};

export type Profile = typeof profiles.$inferSelect;
export type Trip = typeof trips.$inferSelect;
export type Participant = typeof participants.$inferSelect;
