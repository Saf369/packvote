DROP TRIGGER IF EXISTS profiles_set_updated_at;
--> statement-breakpoint
CREATE TRIGGER profiles_set_updated_at
AFTER UPDATE OF full_name, email, avatar_url, password_hash, email_verified_at ON profiles
FOR EACH ROW
BEGIN
  UPDATE profiles SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS trips_set_updated_at;
--> statement-breakpoint
CREATE TRIGGER trips_set_updated_at
AFTER UPDATE OF name, description, starting_location, budget_min, budget_max, start_date, end_date, participant_limit, preferred_destinations, additional_requirements, status, archived_at ON trips
FOR EACH ROW
BEGIN
  UPDATE trips SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS preferences_set_updated_at;
--> statement-breakpoint
CREATE TRIGGER preferences_set_updated_at
AFTER UPDATE OF budget, available_from, available_to, preferred_destinations, interests, accommodation_preferences, food_preferences, additional_requirements ON preferences
FOR EACH ROW
BEGIN
  UPDATE preferences SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS destinations_set_updated_at;
--> statement-breakpoint
CREATE TRIGGER destinations_set_updated_at
AFTER UPDATE OF name, description, estimated_budget, compatibility_score, activities, pros, cons, source_notes, status ON destinations
FOR EACH ROW
BEGIN
  UPDATE destinations SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS trips_validate_status_transition;
--> statement-breakpoint
CREATE TRIGGER trips_validate_status_transition
BEFORE UPDATE OF status ON trips
FOR EACH ROW
WHEN NEW.status <> OLD.status
BEGIN
  SELECT RAISE(ABORT, 'Unarchive this trip before changing its status')
  WHERE OLD.archived_at IS NOT NULL;
  SELECT RAISE(ABORT, 'Invalid trip status transition')
  WHERE NOT (
    NEW.status = OLD.status
    OR (OLD.status, NEW.status) IN (
      ('draft', 'collecting'),
      ('draft', 'cancelled'),
      ('collecting', 'analyzing'),
      ('collecting', 'cancelled'),
      ('analyzing', 'recommendations_ready'),
      ('analyzing', 'collecting'),
      ('analyzing', 'cancelled'),
      ('recommendations_ready', 'voting'),
      ('recommendations_ready', 'analyzing'),
      ('recommendations_ready', 'cancelled'),
      ('voting', 'completed'),
      ('voting', 'recommendations_ready'),
      ('voting', 'cancelled')
    )
  );
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS votes_validate_trip;
--> statement-breakpoint
CREATE TRIGGER votes_validate_trip
BEFORE INSERT ON votes
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Participant and destination must belong to the same trip')
  WHERE (SELECT trip_id FROM participants WHERE id = NEW.participant_id)
    IS NOT (SELECT trip_id FROM destinations WHERE id = NEW.destination_id);
END;
