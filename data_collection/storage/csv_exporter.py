"""CSV export for validated records, collection summary, and coverage.

The exporter never invents rows. It writes exactly the records it receives and
raises if any record carries an unapproved destination, so coverage can never be
inflated by out-of-scope data.
"""

from __future__ import annotations

import csv
from collections import Counter
from pathlib import Path
from typing import Any, Iterable, Mapping

from ..config.destinations import DESTINATIONS, normalize_destination
from ..config.settings import (
    COVERAGE_FILENAME,
    OUTPUT_FILENAMES,
    SUMMARY_FILENAME,
    TARGET_RECORDS_PER_DESTINATION,
)
from ..schemas.accommodation import FIELDS as ACCOMMODATION_FIELDS
from ..schemas.activities import FIELDS as ACTIVITIES_FIELDS
from ..schemas.food import FIELDS as FOOD_FIELDS

LAYER_FIELDS: dict[str, tuple[str, ...]] = {
    "accommodation": ACCOMMODATION_FIELDS,
    "food": FOOD_FIELDS,
    "activities": ACTIVITIES_FIELDS,
}

COVERAGE_COLUMNS: tuple[str, ...] = ("destination", "state") + tuple(
    column
    for layer in LAYER_FIELDS
    for column in (f"{layer}_collected", f"{layer}_target")
)

SUMMARY_COLUMNS: tuple[str, ...] = (
    "layer",
    "target_total",
    "collected_total",
    "destinations_with_records",
    "destinations_total",
)


def _canonical_destination(record: Mapping[str, Any]) -> str:
    destination = normalize_destination(record.get("destination"))
    if destination is None:
        raise ValueError(
            "refusing to export a record with an unapproved destination: "
            f"{record.get('destination')!r}"
        )
    return destination


def _count_by_destination(records: Iterable[Mapping[str, Any]]) -> Counter[str]:
    counts: Counter[str] = Counter()
    for record in records:
        counts[_canonical_destination(record)] += 1
    return counts


def _prepare_output_dir(output_dir: str | Path) -> Path:
    path = Path(output_dir)
    path.mkdir(parents=True, exist_ok=True)
    return path


def export_layer_csv(
    records: Iterable[Mapping[str, Any]], layer: str, output_dir: str | Path
) -> Path:
    """Write one processed layer CSV using the canonical schema."""
    if layer not in LAYER_FIELDS:
        raise ValueError(f"unknown layer: {layer!r}")
    fields = LAYER_FIELDS[layer]
    target = _prepare_output_dir(output_dir) / OUTPUT_FILENAMES[layer]
    with target.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(
            handle, fieldnames=fields, extrasaction="ignore", lineterminator="\n"
        )
        writer.writeheader()
        for record in records:
            _canonical_destination(record)
            writer.writerow({field: record.get(field, "") for field in fields})
    return target


def export_collection_summary(
    records_by_layer: Mapping[str, Iterable[Mapping[str, Any]]],
    output_dir: str | Path,
) -> Path:
    """Write per-layer totals and destination coverage counts."""
    directory = _prepare_output_dir(output_dir)
    rows: list[dict[str, Any]] = []
    for layer in LAYER_FIELDS:
        counts = _count_by_destination(records_by_layer.get(layer, []))
        rows.append(
            {
                "layer": layer,
                "target_total": TARGET_RECORDS_PER_DESTINATION[layer] * len(DESTINATIONS),
                "collected_total": sum(counts.values()),
                "destinations_with_records": sum(
                    1 for destination in DESTINATIONS if counts.get(destination.name, 0)
                ),
                "destinations_total": len(DESTINATIONS),
            }
        )
    target = directory / SUMMARY_FILENAME
    with target.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=SUMMARY_COLUMNS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    return target


def export_destination_coverage(
    records_by_layer: Mapping[str, Iterable[Mapping[str, Any]]],
    output_dir: str | Path,
) -> Path:
    """Write one row per approved destination, including zero counts."""
    directory = _prepare_output_dir(output_dir)
    counts = {
        layer: _count_by_destination(records_by_layer.get(layer, []))
        for layer in LAYER_FIELDS
    }
    target = directory / COVERAGE_FILENAME
    with target.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=COVERAGE_COLUMNS, lineterminator="\n")
        writer.writeheader()
        for destination in DESTINATIONS:
            row: dict[str, Any] = {
                "destination": destination.name,
                "state": destination.state,
            }
            for layer in LAYER_FIELDS:
                row[f"{layer}_collected"] = counts[layer].get(destination.name, 0)
                row[f"{layer}_target"] = TARGET_RECORDS_PER_DESTINATION[layer]
            writer.writerow(row)
    return target


def export_all(
    records_by_layer: Mapping[str, Iterable[Mapping[str, Any]]],
    output_dir: str | Path,
) -> dict[str, Path]:
    """Write the three layer CSVs plus summary and coverage reports."""
    directory = _prepare_output_dir(output_dir)
    paths: dict[str, Path] = {}
    for layer in LAYER_FIELDS:
        paths[layer] = export_layer_csv(
            records_by_layer.get(layer, []), layer, directory
        )
    paths["summary"] = export_collection_summary(records_by_layer, directory)
    paths["coverage"] = export_destination_coverage(records_by_layer, directory)
    return paths
