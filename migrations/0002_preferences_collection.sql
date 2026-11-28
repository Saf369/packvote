ALTER TABLE `trips` ADD COLUMN `preferences_closed_at` text;
--> statement-breakpoint
ALTER TABLE `preferences` ADD COLUMN `transportation_preferences` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `preferences` ADD COLUMN `special_requirements` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `preferences` ADD COLUMN `additional_comments` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `preferences` ADD COLUMN `status` text DEFAULT 'draft' NOT NULL;
--> statement-breakpoint
ALTER TABLE `preferences` ADD COLUMN `submitted_at` text;
--> statement-breakpoint
CREATE INDEX `preferences_status_idx` ON `preferences` (`status`);
--> statement-breakpoint
DROP TRIGGER IF EXISTS trips_set_updated_at;
--> statement-breakpoint
CREATE TRIGGER trips_set_updated_at
AFTER UPDATE OF name, description, starting_location, budget_min, budget_max, start_date, end_date, participant_limit, preferred_destinations, additional_requirements, status, archived_at, preferences_closed_at ON trips
FOR EACH ROW
BEGIN
  UPDATE trips SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS preferences_set_updated_at;
--> statement-breakpoint
CREATE TRIGGER preferences_set_updated_at
AFTER UPDATE OF budget, available_from, available_to, preferred_destinations, interests, accommodation_preferences, food_preferences, transportation_preferences, additional_requirements, special_requirements, additional_comments, status, submitted_at ON preferences
FOR EACH ROW
BEGIN
  UPDATE preferences SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS trips_validate_preferences_closed;
--> statement-breakpoint
CREATE TRIGGER trips_validate_preferences_closed
BEFORE UPDATE OF preferences_closed_at ON trips
FOR EACH ROW
WHEN NEW.preferences_closed_at IS NOT OLD.preferences_closed_at
BEGIN
  SELECT RAISE(ABORT, 'Unarchive this trip before changing preference collection')
  WHERE OLD.archived_at IS NOT NULL;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS preferences_validate_collection_open_insert;
--> statement-breakpoint
CREATE TRIGGER preferences_validate_collection_open_insert
BEFORE INSERT ON preferences
FOR EACH ROW
WHEN (
  SELECT t.preferences_closed_at
  FROM trips t
  JOIN participants p ON p.trip_id = t.id
  WHERE p.id = NEW.participant_id
) IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'Preference collection is closed');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS preferences_validate_collection_open_update;
--> statement-breakpoint
CREATE TRIGGER preferences_validate_collection_open_update
BEFORE UPDATE ON preferences
FOR EACH ROW
WHEN (
  SELECT t.preferences_closed_at
  FROM trips t
  JOIN participants p ON p.trip_id = t.id
  WHERE p.id = NEW.participant_id
) IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'Preference collection is closed');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS preferences_validate_submission_state_insert;
--> statement-breakpoint
CREATE TRIGGER preferences_validate_submission_state_insert
BEFORE INSERT ON preferences
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid preference status')
  WHERE NEW.status NOT IN ('draft', 'submitted');
  SELECT RAISE(ABORT, 'Invalid preference submission state')
  WHERE NOT (
    (NEW.status = 'submitted' AND NEW.submitted_at IS NOT NULL)
    OR (NEW.status = 'draft' AND NEW.submitted_at IS NULL)
  );
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS preferences_validate_submission_state_update;
--> statement-breakpoint
CREATE TRIGGER preferences_validate_submission_state_update
BEFORE UPDATE OF status, submitted_at ON preferences
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Invalid preference status')
  WHERE NEW.status NOT IN ('draft', 'submitted');
  SELECT RAISE(ABORT, 'Invalid preference submission state')
  WHERE NOT (
    (NEW.status = 'submitted' AND NEW.submitted_at IS NOT NULL)
    OR (NEW.status = 'draft' AND NEW.submitted_at IS NULL)
  );
END;
