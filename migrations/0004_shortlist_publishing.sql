ALTER TABLE `trips` ADD COLUMN `shortlist_published_at` text;
--> statement-breakpoint
ALTER TABLE `trips` ADD COLUMN `shortlist_published_by` text REFERENCES `profiles`(`id`) ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE `trips` ADD COLUMN `shortlist_version` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE INDEX `trips_shortlist_published_idx` ON `trips` (`shortlist_published_at`);
--> statement-breakpoint
ALTER TABLE `destinations` ADD COLUMN `published_at` text;
--> statement-breakpoint
ALTER TABLE `destinations` ADD COLUMN `manual` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE INDEX `destinations_published_idx` ON `destinations` (`trip_id`,`published_at`);
--> statement-breakpoint
DROP TRIGGER IF EXISTS trips_set_updated_at;
--> statement-breakpoint
CREATE TRIGGER trips_set_updated_at
AFTER UPDATE OF name, description, starting_location, budget_min, budget_max, start_date, end_date, participant_limit, preferred_destinations, additional_requirements, status, archived_at, preferences_closed_at, shortlist_published_at, shortlist_published_by, shortlist_version ON trips
FOR EACH ROW
BEGIN
  UPDATE trips SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS trips_validate_shortlist_state_insert;
--> statement-breakpoint
CREATE TRIGGER trips_validate_shortlist_state_insert
BEFORE INSERT ON trips
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid shortlist publish state')
  WHERE NOT (
    (NEW.shortlist_published_at IS NULL AND NEW.shortlist_published_by IS NULL)
    OR (NEW.shortlist_published_at IS NOT NULL AND NEW.shortlist_published_by IS NOT NULL)
  );
  SELECT RAISE(ABORT, 'Invalid shortlist published_at')
  WHERE NEW.shortlist_published_at IS NOT NULL AND length(NEW.shortlist_published_at) NOT BETWEEN 20 AND 40;
  SELECT RAISE(ABORT, 'Invalid shortlist version') WHERE NEW.shortlist_version < 0;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS trips_validate_shortlist_state_update;
--> statement-breakpoint
CREATE TRIGGER trips_validate_shortlist_state_update
BEFORE UPDATE OF shortlist_published_at, shortlist_published_by, shortlist_version ON trips
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid shortlist publish state')
  WHERE NOT (
    (NEW.shortlist_published_at IS NULL AND NEW.shortlist_published_by IS NULL)
    OR (NEW.shortlist_published_at IS NOT NULL AND NEW.shortlist_published_by IS NOT NULL)
  );
  SELECT RAISE(ABORT, 'Invalid shortlist published_at')
  WHERE NEW.shortlist_published_at IS NOT NULL AND length(NEW.shortlist_published_at) NOT BETWEEN 20 AND 40;
  SELECT RAISE(ABORT, 'Invalid shortlist version') WHERE NEW.shortlist_version < 0;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS destinations_set_updated_at;
--> statement-breakpoint
CREATE TRIGGER destinations_set_updated_at
AFTER UPDATE OF name, region, country, description, estimated_budget, compatibility_score, activities, accommodation_options, pros, cons, source_notes, suitability_explanation, score_breakdown, potential_conflicts, generation_id, accepted_at, accepted_by, published_at, manual, status ON destinations
FOR EACH ROW
BEGIN
  UPDATE destinations SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS destinations_validate_shortlist_state_insert;
--> statement-breakpoint
CREATE TRIGGER destinations_validate_shortlist_state_insert
BEFORE INSERT ON destinations
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid destination published_at')
  WHERE NEW.published_at IS NOT NULL AND length(NEW.published_at) NOT BETWEEN 20 AND 40;
  SELECT RAISE(ABORT, 'Published destinations must be shortlisted')
  WHERE NEW.published_at IS NOT NULL AND NEW.status <> 'shortlisted';
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS destinations_validate_shortlist_state_update;
--> statement-breakpoint
CREATE TRIGGER destinations_validate_shortlist_state_update
BEFORE UPDATE OF published_at, status ON destinations
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid destination published_at')
  WHERE NEW.published_at IS NOT NULL AND length(NEW.published_at) NOT BETWEEN 20 AND 40;
  SELECT RAISE(ABORT, 'Published destinations must be shortlisted')
  WHERE NEW.published_at IS NOT NULL AND NEW.status <> 'shortlisted';
END;
