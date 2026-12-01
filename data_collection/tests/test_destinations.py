"""Destination scope tests: exactly the nine approved destinations."""

from __future__ import annotations

import unittest

from data_collection.config.destinations import (
    DESTINATIONS,
    DESTINATION_NAMES,
    DESTINATION_SLUGS,
    get_destination,
    is_supported_destination,
    normalize_destination,
)

EXPECTED = (
    ("Srinagar", "Jammu & Kashmir"),
    ("Manali", "Himachal Pradesh"),
    ("Jaipur", "Rajasthan"),
    ("Rishikesh", "Uttarakhand"),
    ("Shillong", "Meghalaya"),
    ("Goa", "Goa"),
    ("Munnar", "Kerala"),
    ("Ooty", "Tamil Nadu"),
    ("Lonavala", "Maharashtra"),
)


class DestinationScopeTests(unittest.TestCase):
    def test_exactly_nine_destinations(self) -> None:
        self.assertEqual(len(DESTINATIONS), 9)
        self.assertEqual(len(DESTINATION_NAMES), 9)
        self.assertEqual(len(set(DESTINATION_NAMES)), 9)

    def test_names_and_states_match_specification(self) -> None:
        actual = tuple((item.name, item.state) for item in DESTINATIONS)
        self.assertEqual(actual, EXPECTED)

    def test_slugs_are_unique_and_lowercase(self) -> None:
        self.assertEqual(len(set(DESTINATION_SLUGS)), len(DESTINATION_SLUGS))
        for slug in DESTINATION_SLUGS:
            self.assertEqual(slug, slug.lower())
            self.assertTrue(slug.strip())

    def test_supported_destinations_pass(self) -> None:
        for name, _state in EXPECTED:
            self.assertTrue(is_supported_destination(name))
            self.assertEqual(normalize_destination(name), name)
            self.assertIsNotNone(get_destination(name))

    def test_input_is_normalized(self) -> None:
        self.assertEqual(normalize_destination("  manali "), "Manali")
        self.assertEqual(normalize_destination("GOA"), "Goa")
        self.assertEqual(normalize_destination("ooty"), "Ooty")
        self.assertEqual(normalize_destination("srinagar"), "Srinagar")

    def test_unapproved_destinations_are_rejected(self) -> None:
        for value in ("Delhi", "Mumbai", "Darjeeling", "", "   ", None, 42):
            self.assertFalse(is_supported_destination(value))
            self.assertIsNone(normalize_destination(value))

    def test_label_includes_state(self) -> None:
        self.assertEqual(get_destination("Jaipur").label, "Jaipur — Rajasthan")


if __name__ == "__main__":
    unittest.main()
