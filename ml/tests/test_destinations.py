"""Destination metadata validation tests."""

from __future__ import annotations

import pandas as pd
import pytest

from packvote_ml.config import PROJECT_ROOT
from packvote_ml.data.destinations import DESTINATION_NAMES, destination_records
from packvote_ml.data.validation import (
    validate_destinations_csv,
    validate_destinations_frame,
)

RAW_DESTINATIONS = PROJECT_ROOT / "datasets" / "raw" / "destinations.csv"


def _destinations_frame() -> pd.DataFrame:
    return pd.DataFrame(destination_records()).astype(str)


def test_raw_destinations_are_valid() -> None:
    report = validate_destinations_csv(RAW_DESTINATIONS)
    assert report.is_valid, report.summary()
    assert report.row_count == 9


def test_all_nine_supported_destinations_present() -> None:
    frame = pd.read_csv(RAW_DESTINATIONS, dtype=str, keep_default_na=False)
    assert set(frame["destination_name"]) == DESTINATION_NAMES
    assert len(frame) == 9


def test_destination_metadata_matches_canonical_records() -> None:
    frame = pd.read_csv(RAW_DESTINATIONS, dtype=str, keep_default_na=False)
    canonical = {record["destination_name"]: record for record in destination_records()}
    for _, row in frame.iterrows():
        record = canonical[row["destination_name"]]
        assert row["state"] == record["state"]
        assert float(row["latitude"]) == pytest.approx(record["latitude"])
        assert float(row["longitude"]) == pytest.approx(record["longitude"])


def test_duplicate_destination_is_rejected() -> None:
    frame = _destinations_frame()
    frame = pd.concat([frame, frame.iloc[[0]]], ignore_index=True)
    report = validate_destinations_frame(frame)
    codes = {issue.code for issue in report.issues}
    assert "duplicate_destination_id" in codes
    assert "duplicate_destination_name" in codes


def test_unknown_destination_is_rejected() -> None:
    frame = _destinations_frame()
    frame.loc[0, "destination_name"] = "Atlantis"
    report = validate_destinations_frame(frame)
    codes = {issue.code for issue in report.issues}
    assert "invalid_destination" in codes
    assert "missing_destinations" in codes


def test_invalid_coordinates_are_rejected() -> None:
    frame = _destinations_frame()
    frame.loc[0, "latitude"] = "999"
    frame.loc[1, "longitude"] = "-999"
    report = validate_destinations_frame(frame)
    codes = {issue.code for issue in report.issues}
    assert "invalid_latitude" in codes
    assert "invalid_longitude" in codes


def test_wrong_state_is_rejected() -> None:
    frame = _destinations_frame()
    frame.loc[0, "state"] = "Wrong State"
    report = validate_destinations_frame(frame)
    codes = {issue.code for issue in report.issues}
    assert "destination_state_mismatch" in codes


def test_invalid_travel_season_is_rejected() -> None:
    frame = _destinations_frame()
    frame.loc[0, "common_travel_seasons"] = "spring,volcano"
    report = validate_destinations_frame(frame)
    codes = {issue.code for issue in report.issues}
    assert "invalid_season" in codes


def test_missing_required_destination_column_is_rejected() -> None:
    frame = _destinations_frame().drop(columns=["state"])
    report = validate_destinations_frame(frame)
    codes = {issue.code for issue in report.issues}
    assert "missing_columns" in codes
