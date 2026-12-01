"""Validation tests for the three collection layers.

The records below are unit-test inputs only. They are never written to the
datasets directories and do not represent collected observations.
"""

from __future__ import annotations

import unittest

from data_collection.validators.accommodation_validator import (
    validate_accommodation_record,
)
from data_collection.validators.activities_validator import (
    validate_activities_record,
)
from data_collection.validators.food_validator import validate_food_record


def accommodation_record(**overrides: object) -> dict[str, object]:
    record: dict[str, object] = {
        "property_name": "Test Property",
        "destination": "Manali",
        "accommodation_category": "hotel",
        "room_type": "deluxe",
        "guest_capacity": 2,
        "check_in_date": "2026-05-01",
        "check_out_date": "2026-05-03",
        "nights": 2,
        "price_inr": 100,
        "price_basis": "per_room_per_night",
        "meal_plan": "breakfast",
        "taxes_included": True,
        "availability": "available",
        "source_name": "unit-test source",
        "source_url": "https://example.invalid/unit-test",
        "observation_timestamp": "2026-05-01T10:00:00+05:30",
    }
    record.update(overrides)
    return record


def food_record(**overrides: object) -> dict[str, object]:
    record: dict[str, object] = {
        "restaurant_name": "Test Restaurant",
        "destination": "Goa",
        "restaurant_category": "casual",
        "cuisine": "local",
        "meal_type": "lunch",
        "item_name": "Test Dish",
        "price_inr": 100,
        "price_basis": "per_item",
        "serving_description": "one plate",
        "source_name": "unit-test source",
        "source_url": "https://example.invalid/unit-test",
        "observation_timestamp": "2026-05-01T10:00:00+05:30",
    }
    record.update(overrides)
    return record


def activities_record(**overrides: object) -> dict[str, object]:
    record: dict[str, object] = {
        "activity_name": "Test Activity",
        "destination": "Ooty",
        "activity_category": "outdoor",
        "duration": "2 hours",
        "season_or_month": "October",
        "price_inr": 100,
        "price_basis": "per_person",
        "included_items": "guide",
        "operator_or_venue": "Test Operator",
        "source_name": "unit-test source",
        "source_url": "https://example.invalid/unit-test",
        "observation_timestamp": "2026-05-01T10:00:00+05:30",
    }
    record.update(overrides)
    return record


class AccommodationValidatorTests(unittest.TestCase):
    def test_valid_record_passes(self) -> None:
        self.assertEqual(validate_accommodation_record(accommodation_record()), [])

    def test_unapproved_destination_rejected(self) -> None:
        errors = validate_accommodation_record(
            accommodation_record(destination="Delhi")
        )
        self.assertTrue(any("approved list" in error for error in errors))

    def test_invalid_price_rejected(self) -> None:
        for price in (0, -5, "not-a-number", None):
            errors = validate_accommodation_record(
                accommodation_record(price_inr=price)
            )
            self.assertTrue(
                any("price_inr" in error for error in errors),
                msg=f"price {price!r} should be rejected",
            )

    def test_ambiguous_price_basis_rejected(self) -> None:
        errors = validate_accommodation_record(
            accommodation_record(price_basis="per day")
        )
        self.assertTrue(any("price_basis" in error for error in errors))

    def test_missing_source_url_rejected(self) -> None:
        errors = validate_accommodation_record(
            accommodation_record(source_url="")
        )
        self.assertTrue(any("source_url" in error for error in errors))

    def test_invalid_timestamp_rejected(self) -> None:
        errors = validate_accommodation_record(
            accommodation_record(observation_timestamp="01-05-2026")
        )
        self.assertTrue(any("ISO-8601" in error for error in errors))

    def test_nights_must_be_positive(self) -> None:
        errors = validate_accommodation_record(accommodation_record(nights=0))
        self.assertTrue(any("nights" in error for error in errors))

    def test_check_out_must_follow_check_in(self) -> None:
        errors = validate_accommodation_record(
            accommodation_record(check_out_date="2026-04-30")
        )
        self.assertTrue(
            any("check_out_date must be after" in error for error in errors)
        )


class FoodValidatorTests(unittest.TestCase):
    def test_valid_record_passes(self) -> None:
        self.assertEqual(validate_food_record(food_record()), [])

    def test_per_person_basis_not_allowed_for_food(self) -> None:
        errors = validate_food_record(food_record(price_basis="per_person"))
        self.assertTrue(any("price_basis" in error for error in errors))

    def test_missing_restaurant_name_rejected(self) -> None:
        errors = validate_food_record(food_record(restaurant_name=""))
        self.assertTrue(any("restaurant_name" in error for error in errors))


class ActivitiesValidatorTests(unittest.TestCase):
    def test_valid_per_person_record_passes(self) -> None:
        self.assertEqual(validate_activities_record(activities_record()), [])

    def test_per_group_basis_allowed(self) -> None:
        self.assertEqual(
            validate_activities_record(activities_record(price_basis="per_group")),
            [],
        )

    def test_per_item_basis_not_allowed_for_activities(self) -> None:
        errors = validate_activities_record(activities_record(price_basis="per_item"))
        self.assertTrue(any("price_basis" in error for error in errors))

    def test_missing_operator_rejected(self) -> None:
        errors = validate_activities_record(activities_record(operator_or_venue=""))
        self.assertTrue(any("operator_or_venue" in error for error in errors))


class NonMappingRecordTests(unittest.TestCase):
    def test_non_mapping_record_rejected(self) -> None:
        self.assertEqual(
            validate_food_record("not a record"),
            ["record must be a mapping of field names to values"],
        )


if __name__ == "__main__":
    unittest.main()
