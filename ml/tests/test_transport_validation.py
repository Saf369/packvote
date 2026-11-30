"""Transport observation validation tests."""

from __future__ import annotations

import pandas as pd

from packvote_ml.config import PROJECT_ROOT
from packvote_ml.data.validation import (
    validate_transport_csv,
    validate_transport_frame,
)

FIXTURE = (
    PROJECT_ROOT
    / "tests"
    / "fixtures"
    / "synthetic"
    / "transport_prices.csv"
)


def _valid_frame() -> pd.DataFrame:
    return pd.read_csv(FIXTURE, dtype=str, keep_default_na=False)


def _codes(frame: pd.DataFrame) -> set[str]:
    report = validate_transport_frame(frame)
    assert not report.is_valid
    return {issue.code for issue in report.issues}


def test_valid_synthetic_transport_fixture() -> None:
    report = validate_transport_csv(FIXTURE)
    assert report.is_valid, report.summary()


def test_invalid_destination_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "destination"] = "Paris"
    assert "invalid_destination" in _codes(frame)


def test_duplicate_observation_id_is_rejected() -> None:
    frame = pd.concat([_valid_frame(), _valid_frame()], ignore_index=True)
    assert "duplicate_observation_id" in _codes(frame)


def test_negative_and_non_numeric_prices_are_rejected() -> None:
    for price in ("-100", "0", "not-a-price", "\u20b9100"):
        frame = _valid_frame()
        frame.loc[0, "price_inr"] = price
        codes = _codes(frame)
        assert "invalid_price" in codes


def test_incorrect_price_basis_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "transport_mode"] = "cab"
    frame.loc[0, "vehicle_category"] = "sedan"
    frame.loc[0, "price_basis"] = "per_person"
    assert "incorrect_price_basis" in _codes(frame)


def test_unsupported_transport_mode_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "transport_mode"] = "flight"
    assert "unsupported_transport_mode" in _codes(frame)


def test_invalid_date_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "travel_date"] = "2026-02-30"
    assert "invalid_date" in _codes(frame)


def test_invalid_travel_month_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "travel_month"] = "13"
    assert "invalid_travel_month" in _codes(frame)


def test_travel_month_mismatch_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "travel_month"] = "6"
    assert "travel_month_mismatch" in _codes(frame)


def test_invalid_distance_is_rejected() -> None:
    for distance in ("0", "-5", "far"):
        frame = _valid_frame()
        frame.loc[0, "distance_km"] = distance
        assert "invalid_distance" in _codes(frame)


def test_missing_required_field_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "provider"] = ""
    assert "missing_required" in _codes(frame)


def test_invalid_availability_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "availability_status"] = "maybe"
    assert "invalid_availability_status" in _codes(frame)


def test_invalid_observed_at_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "observed_at"] = "yesterday"
    assert "invalid_observed_at" in _codes(frame)


def test_train_requires_train_class() -> None:
    frame = _valid_frame()
    frame.loc[0, "transport_mode"] = "train"
    frame.loc[0, "vehicle_category"] = ""
    frame.loc[0, "train_class"] = ""
    assert "missing_required" in _codes(frame)


def test_missing_required_column_is_rejected() -> None:
    frame = _valid_frame().drop(columns=["source"])
    report = validate_transport_frame(frame)
    codes = {issue.code for issue in report.issues}
    assert "missing_columns" in codes
