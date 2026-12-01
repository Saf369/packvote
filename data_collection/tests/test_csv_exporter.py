"""CSV export tests for layer files, summary, and destination coverage."""

from __future__ import annotations

import csv
import tempfile
import unittest
from pathlib import Path

from data_collection.config.destinations import DESTINATION_NAMES
from data_collection.config.settings import (
    COVERAGE_FILENAME,
    SUMMARY_FILENAME,
)
from data_collection.schemas.accommodation import FIELDS as ACCOMMODATION_FIELDS
from data_collection.schemas.activities import FIELDS as ACTIVITIES_FIELDS
from data_collection.schemas.food import FIELDS as FOOD_FIELDS
from data_collection.storage.csv_exporter import export_all, export_layer_csv


def read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle))


class CsvExporterTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.output_dir = Path(self.temporary_directory.name)
        self.records = {
            "accommodation": [
                {"destination": "Goa", "property_name": "A"},
                {"destination": "Goa", "property_name": "B"},
                {"destination": "Manali", "property_name": "C"},
            ],
            "food": [{"destination": "Goa", "restaurant_name": "D"}],
            "activities": [],
        }

    def tearDown(self) -> None:
        self.temporary_directory.cleanup()

    def test_layer_csv_uses_canonical_header(self) -> None:
        path = export_layer_csv(
            self.records["accommodation"], "accommodation", self.output_dir
        )
        with path.open(encoding="utf-8", newline="") as handle:
            header = next(csv.reader(handle))
        self.assertEqual(tuple(header), ACCOMMODATION_FIELDS)

    def test_export_all_writes_every_output(self) -> None:
        paths = export_all(self.records, self.output_dir)
        self.assertTrue(paths["accommodation"].is_file())
        self.assertTrue(paths["food"].is_file())
        self.assertTrue(paths["activities"].is_file())
        self.assertTrue(paths["summary"].is_file())
        self.assertTrue(paths["coverage"].is_file())
        self.assertEqual(paths["summary"].name, SUMMARY_FILENAME)
        self.assertEqual(paths["coverage"].name, COVERAGE_FILENAME)

    def test_coverage_lists_all_nine_destinations(self) -> None:
        paths = export_all(self.records, self.output_dir)
        rows = read_csv(paths["coverage"])
        self.assertEqual(len(rows), 9)
        self.assertEqual(tuple(row["destination"] for row in rows), DESTINATION_NAMES)

    def test_coverage_counts_match_records(self) -> None:
        paths = export_all(self.records, self.output_dir)
        rows = {row["destination"]: row for row in read_csv(paths["coverage"])}
        self.assertEqual(rows["Goa"]["accommodation_collected"], "2")
        self.assertEqual(rows["Goa"]["food_collected"], "1")
        self.assertEqual(rows["Manali"]["accommodation_collected"], "1")
        self.assertEqual(rows["Munnar"]["accommodation_collected"], "0")
        self.assertEqual(rows["Munnar"]["food_collected"], "0")
        self.assertEqual(rows["Munnar"]["activities_collected"], "0")

    def test_summary_totals(self) -> None:
        paths = export_all(self.records, self.output_dir)
        rows = {row["layer"]: row for row in read_csv(paths["summary"])}
        self.assertEqual(rows["accommodation"]["collected_total"], "3")
        self.assertEqual(rows["food"]["collected_total"], "1")
        self.assertEqual(rows["activities"]["collected_total"], "0")
        self.assertEqual(rows["accommodation"]["target_total"], "1800")
        self.assertEqual(rows["food"]["target_total"], "1800")
        self.assertEqual(rows["activities"]["target_total"], "900")
        self.assertEqual(rows["accommodation"]["destinations_with_records"], "2")
        self.assertEqual(rows["activities"]["destinations_with_records"], "0")

    def test_unapproved_destination_is_never_exported(self) -> None:
        with self.assertRaises(ValueError):
            export_layer_csv(
                [{"destination": "Delhi"}], "food", self.output_dir
            )

    def test_food_and_activity_headers_match_schemas(self) -> None:
        export_all(self.records, self.output_dir)
        food_header = tuple(
            read_csv(self.output_dir / "food.csv")[0].keys()
        ) if self.records["food"] else None
        self.assertEqual(food_header, FOOD_FIELDS)
        activities_path = export_layer_csv([], "activities", self.output_dir)
        with activities_path.open(encoding="utf-8", newline="") as handle:
            header = next(csv.reader(handle))
        self.assertEqual(tuple(header), ACTIVITIES_FIELDS)


if __name__ == "__main__":
    unittest.main()
