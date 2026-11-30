"""Tests for the committed raw dataset templates."""

from __future__ import annotations

import pandas as pd

from packvote_ml.config import PROJECT_ROOT
from packvote_ml.data.schemas import (
    ACCOMMODATION_COLUMNS,
    DESTINATION_COLUMNS,
    TRANSPORT_COLUMNS,
)
from packvote_ml.data.validation import validate_raw_directory

RAW_DIR = PROJECT_ROOT / "datasets" / "raw"


def _read(name: str) -> pd.DataFrame:
    return pd.read_csv(RAW_DIR / name, dtype=str, keep_default_na=False)


def test_raw_directory_validates() -> None:
    reports = validate_raw_directory(RAW_DIR)
    for report in reports.values():
        assert report.is_valid, report.summary()


def test_raw_transport_template_has_exact_schema_and_no_rows() -> None:
    frame = _read("transport_prices.csv")
    assert list(frame.columns) == TRANSPORT_COLUMNS
    assert len(frame) == 0


def test_raw_accommodation_template_has_exact_schema_and_no_rows() -> None:
    frame = _read("accommodation_prices.csv")
    assert list(frame.columns) == ACCOMMODATION_COLUMNS
    assert len(frame) == 0


def test_raw_destinations_have_nine_records() -> None:
    frame = _read("destinations.csv")
    assert list(frame.columns) == DESTINATION_COLUMNS
    assert len(frame) == 9
    assert frame["destination_name"].is_unique
    assert frame["destination_id"].is_unique


def test_raw_price_templates_contain_no_synthetic_rows() -> None:
    for name in ("transport_prices.csv", "accommodation_prices.csv"):
        frame = _read(name)
        assert len(frame) == 0
        assert "SYNTHETIC / PIPELINE TEST ONLY" not in frame.to_string()


def test_synthetic_fixtures_are_explicitly_labelled() -> None:
    fixtures = PROJECT_ROOT / "tests" / "fixtures" / "synthetic"
    for name in ("transport_prices.csv", "accommodation_prices.csv"):
        frame = pd.read_csv(fixtures / name, dtype=str, keep_default_na=False)
        assert set(frame["source"]) == {"SYNTHETIC / PIPELINE TEST ONLY"}
        assert set(frame["provider"]) == {"TEST_FIXTURE"}
