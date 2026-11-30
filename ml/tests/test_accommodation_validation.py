"""Accommodation observation validation tests."""

from __future__ import annotations

import pandas as pd

from packvote_ml.config import PROJECT_ROOT
from packvote_ml.data.validation import (
    validate_accommodation_csv,
    validate_accommodation_frame,
)

FIXTURE = (
    PROJECT_ROOT
    / "tests"
    / "fixtures"
    / "synthetic"
    / "accommodation_prices.csv"
)


def _valid_frame() -> pd.DataFrame:
    return pd.read_csv(FIXTURE, dtype=str, keep_default_na=False)


def _codes(frame: pd.DataFrame) -> set[str]:
    report = validate_accommodation_frame(frame)
    assert not report.is_valid
    return {issue.code for issue in report.issues}


def test_valid_synthetic_accommodation_fixture() -> None:
    report = validate_accommodation_csv(FIXTURE)
    assert report.is_valid, report.summary()


def test_invalid_destination_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "destination"] = "Paris"
    assert "invalid_destination" in _codes(frame)


def test_duplicate_observation_id_is_rejected() -> None:
    frame = pd.concat([_valid_frame(), _valid_frame()], ignore_index=True)
    assert "duplicate_observation_id" in _codes(frame)


def test_invalid_accommodation_price_is_rejected() -> None:
    for price in ("0", "-500", "not-a-price", "\u20b93500"):
        frame = _valid_frame()
        frame.loc[0, "price_per_room_per_night_inr"] = price
        assert "invalid_price" in _codes(frame)


def test_negative_taxes_are_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "taxes_inr"] = "-1"
    assert "invalid_taxes" in _codes(frame)


def test_invalid_date_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "travel_date"] = "not-a-date"
    assert "invalid_date" in _codes(frame)


def test_invalid_stay_counts_are_rejected() -> None:
    for column, code in (
        ("guest_count", "invalid_guest_count"),
        ("room_count", "invalid_room_count"),
        ("nights", "invalid_nights"),
    ):
        frame = _valid_frame()
        frame.loc[0, column] = "0"
        assert code in _codes(frame)


def test_invalid_meal_plan_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "meal_plan"] = "buffet"
    assert "invalid_meal_plan" in _codes(frame)


def test_missing_required_field_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "source"] = ""
    assert "missing_required" in _codes(frame)


def test_invalid_observed_at_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "observed_at"] = "2026-04-01"
    assert "invalid_observed_at" in _codes(frame)


def test_invalid_availability_is_rejected() -> None:
    frame = _valid_frame()
    frame.loc[0, "availability_status"] = "sold-out?"
    assert "invalid_availability_status" in _codes(frame)


def test_missing_required_column_is_rejected() -> None:
    frame = _valid_frame().drop(columns=["taxes_inr"])
    report = validate_accommodation_frame(frame)
    codes = {issue.code for issue in report.issues}
    assert "missing_columns" in codes
