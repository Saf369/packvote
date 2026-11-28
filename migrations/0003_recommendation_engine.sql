ALTER TABLE `destinations` ADD COLUMN `region` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `destinations` ADD COLUMN `country` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `destinations` ADD COLUMN `accommodation_options` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `destinations` ADD COLUMN `suitability_explanation` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `destinations` ADD COLUMN `score_breakdown` text DEFAULT '{}' NOT NULL;
--> statement-breakpoint
ALTER TABLE `destinations` ADD COLUMN `potential_conflicts` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `destinations` ADD COLUMN `generation_id` text REFERENCES `ai_usage`(`id`) ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE `destinations` ADD COLUMN `accepted_at` text;
--> statement-breakpoint
ALTER TABLE `destinations` ADD COLUMN `accepted_by` text REFERENCES `profiles`(`id`) ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX `destinations_generation_id_idx` ON `destinations` (`generation_id`);
--> statement-breakpoint
ALTER TABLE `prompts` ADD COLUMN `variant` text DEFAULT 'control' NOT NULL;
--> statement-breakpoint
ALTER TABLE `prompts` ADD COLUMN `traffic_weight` integer DEFAULT 100 NOT NULL;
--> statement-breakpoint
DROP INDEX IF EXISTS `prompts_name_version_unique`;
--> statement-breakpoint
CREATE UNIQUE INDEX `prompts_name_version_variant_unique` ON `prompts` (`prompt_name`,`version`,`variant`);
--> statement-breakpoint
ALTER TABLE `ai_usage` ADD COLUMN `prompt_name` text DEFAULT 'destination_recommendations' NOT NULL;
--> statement-breakpoint
ALTER TABLE `ai_usage` ADD COLUMN `ab_variant` text DEFAULT 'control' NOT NULL;
--> statement-breakpoint
ALTER TABLE `ai_usage` ADD COLUMN `prompt_selection` text DEFAULT 'default' NOT NULL;
--> statement-breakpoint
ALTER TABLE `ai_usage` ADD COLUMN `request_fingerprint` text;
--> statement-breakpoint
ALTER TABLE `ai_usage` ADD COLUMN `score_weights` text DEFAULT '{}' NOT NULL;
--> statement-breakpoint
ALTER TABLE `ai_usage` ADD COLUMN `attempts` integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
CREATE INDEX `ai_usage_fingerprint_idx` ON `ai_usage` (`trip_id`,`request_fingerprint`,`status`);
--> statement-breakpoint
DROP TRIGGER IF EXISTS destinations_set_updated_at;
--> statement-breakpoint
CREATE TRIGGER destinations_set_updated_at
AFTER UPDATE OF name, region, country, description, estimated_budget, compatibility_score, activities, accommodation_options, pros, cons, source_notes, suitability_explanation, score_breakdown, potential_conflicts, generation_id, accepted_at, accepted_by, status ON destinations
FOR EACH ROW
BEGIN
  UPDATE destinations SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS destinations_validate_recommendation_fields_insert;
--> statement-breakpoint
CREATE TRIGGER destinations_validate_recommendation_fields_insert
BEFORE INSERT ON destinations
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid destination region or country')
  WHERE length(NEW.region) > 120 OR length(NEW.country) > 120;
  SELECT RAISE(ABORT, 'Invalid destination JSON')
  WHERE json_valid(NEW.accommodation_options) = 0 OR json_valid(NEW.score_breakdown) = 0 OR json_valid(NEW.potential_conflicts) = 0;
  SELECT RAISE(ABORT, 'Invalid destination array limits')
  WHERE json_array_length(NEW.accommodation_options) > 4 OR json_array_length(NEW.potential_conflicts) > 10;
  SELECT RAISE(ABORT, 'Invalid destination acceptance state')
  WHERE NOT (
    (NEW.accepted_at IS NULL AND NEW.accepted_by IS NULL)
    OR (NEW.accepted_at IS NOT NULL AND NEW.accepted_by IS NOT NULL)
  );
  SELECT RAISE(ABORT, 'Invalid destination accepted_at')
  WHERE NEW.accepted_at IS NOT NULL AND length(NEW.accepted_at) NOT BETWEEN 20 AND 40;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS destinations_validate_recommendation_fields_update;
--> statement-breakpoint
CREATE TRIGGER destinations_validate_recommendation_fields_update
BEFORE UPDATE OF region, country, accommodation_options, score_breakdown, potential_conflicts, accepted_at, accepted_by ON destinations
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid destination region or country')
  WHERE length(NEW.region) > 120 OR length(NEW.country) > 120;
  SELECT RAISE(ABORT, 'Invalid destination JSON')
  WHERE json_valid(NEW.accommodation_options) = 0 OR json_valid(NEW.score_breakdown) = 0 OR json_valid(NEW.potential_conflicts) = 0;
  SELECT RAISE(ABORT, 'Invalid destination array limits')
  WHERE json_array_length(NEW.accommodation_options) > 4 OR json_array_length(NEW.potential_conflicts) > 10;
  SELECT RAISE(ABORT, 'Invalid destination acceptance state')
  WHERE NOT (
    (NEW.accepted_at IS NULL AND NEW.accepted_by IS NULL)
    OR (NEW.accepted_at IS NOT NULL AND NEW.accepted_by IS NOT NULL)
  );
  SELECT RAISE(ABORT, 'Invalid destination accepted_at')
  WHERE NEW.accepted_at IS NOT NULL AND length(NEW.accepted_at) NOT BETWEEN 20 AND 40;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS prompts_validate_variant_config_insert;
--> statement-breakpoint
CREATE TRIGGER prompts_validate_variant_config_insert
BEFORE INSERT ON prompts
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid prompt variant') WHERE length(trim(NEW.variant)) NOT BETWEEN 1 AND 60;
  SELECT RAISE(ABORT, 'Invalid prompt traffic weight') WHERE NEW.traffic_weight NOT BETWEEN 0 AND 100;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS prompts_validate_variant_config_update;
--> statement-breakpoint
CREATE TRIGGER prompts_validate_variant_config_update
BEFORE UPDATE OF variant, traffic_weight ON prompts
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid prompt variant') WHERE length(trim(NEW.variant)) NOT BETWEEN 1 AND 60;
  SELECT RAISE(ABORT, 'Invalid prompt traffic weight') WHERE NEW.traffic_weight NOT BETWEEN 0 AND 100;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS ai_usage_validate_generation_metadata_insert;
--> statement-breakpoint
CREATE TRIGGER ai_usage_validate_generation_metadata_insert
BEFORE INSERT ON ai_usage
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid prompt name') WHERE length(trim(NEW.prompt_name)) NOT BETWEEN 1 AND 120;
  SELECT RAISE(ABORT, 'Invalid A/B variant') WHERE length(trim(NEW.ab_variant)) NOT BETWEEN 1 AND 60;
  SELECT RAISE(ABORT, 'Invalid prompt selection')
  WHERE NEW.prompt_selection NOT IN ('default', 'env_override', 'explicit_version');
  SELECT RAISE(ABORT, 'Invalid attempt count') WHERE NEW.attempts NOT BETWEEN 1 AND 5;
  SELECT RAISE(ABORT, 'Invalid score weights JSON') WHERE json_valid(NEW.score_weights) = 0;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS ai_usage_validate_generation_metadata_update;
--> statement-breakpoint
CREATE TRIGGER ai_usage_validate_generation_metadata_update
BEFORE UPDATE OF prompt_name, ab_variant, prompt_selection, attempts, score_weights ON ai_usage
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid prompt name') WHERE length(trim(NEW.prompt_name)) NOT BETWEEN 1 AND 120;
  SELECT RAISE(ABORT, 'Invalid A/B variant') WHERE length(trim(NEW.ab_variant)) NOT BETWEEN 1 AND 60;
  SELECT RAISE(ABORT, 'Invalid prompt selection')
  WHERE NEW.prompt_selection NOT IN ('default', 'env_override', 'explicit_version');
  SELECT RAISE(ABORT, 'Invalid attempt count') WHERE NEW.attempts NOT BETWEEN 1 AND 5;
  SELECT RAISE(ABORT, 'Invalid score weights JSON') WHERE json_valid(NEW.score_weights) = 0;
END;
