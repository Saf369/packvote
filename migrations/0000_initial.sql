CREATE TABLE `ai_usage` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`provider` text NOT NULL,
	`model` text NOT NULL,
	`prompt_version` integer NOT NULL,
	`input_tokens` integer DEFAULT 0 NOT NULL,
	`output_tokens` integer DEFAULT 0 NOT NULL,
	`estimated_cost` real DEFAULT 0 NOT NULL,
	`latency_ms` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`error_message` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "ai_usage_provider_length" CHECK(length(trim("ai_usage"."provider")) between 1 and 80),
	CONSTRAINT "ai_usage_model_length" CHECK(length(trim("ai_usage"."model")) between 1 and 120),
	CONSTRAINT "ai_usage_prompt_version" CHECK("ai_usage"."prompt_version" > 0),
	CONSTRAINT "ai_usage_input_tokens" CHECK("ai_usage"."input_tokens" >= 0),
	CONSTRAINT "ai_usage_output_tokens" CHECK("ai_usage"."output_tokens" >= 0),
	CONSTRAINT "ai_usage_estimated_cost" CHECK("ai_usage"."estimated_cost" >= 0),
	CONSTRAINT "ai_usage_latency_ms" CHECK("ai_usage"."latency_ms" >= 0),
	CONSTRAINT "ai_usage_status_valid" CHECK("ai_usage"."status" in ('pending', 'success', 'failed')),
	CONSTRAINT "ai_usage_error_message" CHECK(("ai_usage"."status" = 'failed' and "ai_usage"."error_message" is not null) or ("ai_usage"."status" <> 'failed' and "ai_usage"."error_message" is null))
);
--> statement-breakpoint
CREATE INDEX `ai_usage_trip_created_idx` ON `ai_usage` (`trip_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_usage_status_idx` ON `ai_usage` (`status`);--> statement-breakpoint
CREATE TABLE `destinations` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`estimated_budget` real DEFAULT 0 NOT NULL,
	`compatibility_score` real DEFAULT 0 NOT NULL,
	`activities` text DEFAULT '[]' NOT NULL,
	`pros` text DEFAULT '[]' NOT NULL,
	`cons` text DEFAULT '[]' NOT NULL,
	`source_notes` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'suggested' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "destinations_name_length" CHECK(length(trim("destinations"."name")) between 1 and 160),
	CONSTRAINT "destinations_budget" CHECK("destinations"."estimated_budget" >= 0),
	CONSTRAINT "destinations_compatibility_score" CHECK("destinations"."compatibility_score" between 0 and 100),
	CONSTRAINT "destinations_status_valid" CHECK("destinations"."status" in ('suggested', 'shortlisted', 'selected', 'rejected')),
	CONSTRAINT "destinations_array_limits" CHECK(json_array_length("destinations"."activities") <= 50 and json_array_length("destinations"."pros") <= 30 and json_array_length("destinations"."cons") <= 30)
);
--> statement-breakpoint
CREATE INDEX `destinations_trip_id_idx` ON `destinations` (`trip_id`);--> statement-breakpoint
CREATE INDEX `destinations_trip_status_idx` ON `destinations` (`trip_id`,`status`);--> statement-breakpoint
CREATE TABLE `invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`revoked_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "invitations_token_hash_length" CHECK(length("invitations"."token_hash") = 64),
	CONSTRAINT "invitations_expiry" CHECK("invitations"."expires_at" > "invitations"."created_at")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_token_hash_unique` ON `invitations` (`token_hash`);--> statement-breakpoint
CREATE INDEX `invitations_trip_id_idx` ON `invitations` (`trip_id`);--> statement-breakpoint
CREATE INDEX `invitations_expires_at_idx` ON `invitations` (`expires_at`);--> statement-breakpoint
CREATE TABLE `participants` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`name` text NOT NULL,
	`email` text,
	`access_token_hash` text NOT NULL,
	`status` text DEFAULT 'invited' NOT NULL,
	`joined_at` text,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "participants_name_length" CHECK(length(trim("participants"."name")) between 1 and 120),
	CONSTRAINT "participants_token_hash_length" CHECK(length("participants"."access_token_hash") = 64),
	CONSTRAINT "participants_status_valid" CHECK("participants"."status" in ('invited', 'joined', 'declined')),
	CONSTRAINT "participants_joined_at" CHECK(("participants"."status" = 'joined' and "participants"."joined_at" is not null) or ("participants"."status" <> 'joined' and "participants"."joined_at" is null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `participants_access_token_hash_unique` ON `participants` (`access_token_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `participants_trip_email_unique` ON `participants` (`trip_id`,`email`);--> statement-breakpoint
CREATE INDEX `participants_trip_id_idx` ON `participants` (`trip_id`);--> statement-breakpoint
CREATE INDEX `participants_status_idx` ON `participants` (`status`);--> statement-breakpoint
CREATE TABLE `password_reset_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`used_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `password_reset_tokens_hash_unique` ON `password_reset_tokens` (`token_hash`);--> statement-breakpoint
CREATE INDEX `password_reset_tokens_user_id_idx` ON `password_reset_tokens` (`user_id`);--> statement-breakpoint
CREATE TABLE `preferences` (
	`id` text PRIMARY KEY NOT NULL,
	`participant_id` text NOT NULL,
	`budget` real DEFAULT 0 NOT NULL,
	`available_from` text,
	`available_to` text,
	`preferred_destinations` text DEFAULT '[]' NOT NULL,
	`interests` text DEFAULT '[]' NOT NULL,
	`accommodation_preferences` text DEFAULT '[]' NOT NULL,
	`food_preferences` text DEFAULT '[]' NOT NULL,
	`additional_requirements` text DEFAULT '' NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "preferences_budget" CHECK("preferences"."budget" >= 0),
	CONSTRAINT "preferences_date_order" CHECK(("preferences"."available_from" is null and "preferences"."available_to" is null) or "preferences"."available_to" >= "preferences"."available_from"),
	CONSTRAINT "preferences_destinations_json" CHECK(json_valid("preferences"."preferred_destinations")),
	CONSTRAINT "preferences_interests_json" CHECK(json_valid("preferences"."interests")),
	CONSTRAINT "preferences_accommodation_json" CHECK(json_valid("preferences"."accommodation_preferences")),
	CONSTRAINT "preferences_food_json" CHECK(json_valid("preferences"."food_preferences")),
	CONSTRAINT "preferences_array_limits" CHECK(json_array_length("preferences"."preferred_destinations") <= 30 and json_array_length("preferences"."interests") <= 30 and json_array_length("preferences"."accommodation_preferences") <= 30 and json_array_length("preferences"."food_preferences") <= 30)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `preferences_participant_id_unique` ON `preferences` (`participant_id`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`full_name` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`avatar_url` text,
	`email_verified_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "profiles_full_name_length" CHECK(length(trim("profiles"."full_name")) between 1 and 120),
	CONSTRAINT "profiles_email_length" CHECK(length(trim("profiles"."email")) between 1 and 320)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_email_unique` ON `profiles` (`email`);--> statement-breakpoint
CREATE TABLE `prompts` (
	`id` text PRIMARY KEY NOT NULL,
	`prompt_name` text NOT NULL,
	`version` integer NOT NULL,
	`prompt_template` text NOT NULL,
	`active` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "prompts_name_length" CHECK(length(trim("prompts"."prompt_name")) between 1 and 120),
	CONSTRAINT "prompts_template_length" CHECK(length(trim("prompts"."prompt_template")) > 0),
	CONSTRAINT "prompts_version" CHECK("prompts"."version" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `prompts_name_version_unique` ON `prompts` (`prompt_name`,`version`);--> statement-breakpoint
CREATE INDEX `prompts_active_idx` ON `prompts` (`active`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`last_seen_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`user_agent` text,
	`ip_address` text,
	FOREIGN KEY (`user_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_hash_unique` ON `sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `sessions_user_id_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_expires_at_idx` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `trips` (
	`id` text PRIMARY KEY NOT NULL,
	`organizer_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`starting_location` text DEFAULT '' NOT NULL,
	`budget_min` real DEFAULT 0 NOT NULL,
	`budget_max` real DEFAULT 0 NOT NULL,
	`start_date` text,
	`end_date` text,
	`participant_limit` integer DEFAULT 10 NOT NULL,
	`preferred_destinations` text DEFAULT '[]' NOT NULL,
	`additional_requirements` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`archived_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`organizer_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "trips_name_length" CHECK(length(trim("trips"."name")) between 1 and 160),
	CONSTRAINT "trips_budget_min" CHECK("trips"."budget_min" >= 0),
	CONSTRAINT "trips_budget_max" CHECK("trips"."budget_max" >= "trips"."budget_min"),
	CONSTRAINT "trips_participant_limit" CHECK("trips"."participant_limit" between 1 and 200),
	CONSTRAINT "trips_status_valid" CHECK("trips"."status" in ('draft', 'collecting', 'analyzing', 'recommendations_ready', 'voting', 'completed', 'cancelled')),
	CONSTRAINT "trips_date_order" CHECK(("trips"."start_date" is null and "trips"."end_date" is null) or "trips"."end_date" >= "trips"."start_date"),
	CONSTRAINT "trips_preferred_destinations_json" CHECK(json_valid("trips"."preferred_destinations")),
	CONSTRAINT "trips_preferred_destinations_limit" CHECK(json_array_length("trips"."preferred_destinations") <= 20)
);
--> statement-breakpoint
CREATE INDEX `trips_organizer_id_idx` ON `trips` (`organizer_id`);--> statement-breakpoint
CREATE INDEX `trips_status_idx` ON `trips` (`status`);--> statement-breakpoint
CREATE INDEX `trips_archived_at_idx` ON `trips` (`archived_at`);--> statement-breakpoint
CREATE TABLE `votes` (
	`id` text PRIMARY KEY NOT NULL,
	`participant_id` text NOT NULL,
	`destination_id` text NOT NULL,
	`rank` integer NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`destination_id`) REFERENCES `destinations`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "votes_rank_range" CHECK("votes"."rank" between 1 and 100)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `votes_participant_destination_unique` ON `votes` (`participant_id`,`destination_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `votes_participant_rank_unique` ON `votes` (`participant_id`,`rank`);--> statement-breakpoint
CREATE INDEX `votes_participant_id_idx` ON `votes` (`participant_id`);--> statement-breakpoint
CREATE INDEX `votes_destination_id_idx` ON `votes` (`destination_id`);