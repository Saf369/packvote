"""Reusable validation for PackVote transport, accommodation, and destination data."""

from __future__ import annotations

import argparse
import math
import re
import sys
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Collection, Iterable, Mapping

import pandas as pd

from .destinations import DESTINATION_NAMES, DESTINATION_STATES
from .schemas import (
    ACCOMMODATION_COLUMNS,
    AVAILABILITY_STATUSES,
    DESTINATION_COLUMNS,
    MEAL_PLANS,
    PRICE_BASIS_VALUES,
    SEASONS,
    TRANSPORT_COLUMNS,
    TRANSPORT_MODES,
    TRANSPORT_PRICE_BASIS,
)

_DESTINATION_ID_PATTERN = re.compile(r"^[a-z0-9_]+$")

_TRANSPORT_REQUIRED = (
    "observation_id",
    "origin_city",
    "origin_state",
    "destination",
    "transport_mode",
    "distance_km",
    "travel_date",
    "travel_month",
    "season",
    "is_weekend",
    "group_size",
    "advance_booking_days",
    "price_inr",
    "price_basis",
    "provider",
    "source",
    "observed_at",
    "availability_status",
)

_ACCOMMODATION_REQUIRED = (
    "observation_id",
    "destination",
    "accommodation_type",
    "travel_date",
    "travel_month",
    "season",
    "is_weekend",
    "accommodation_category",
    "guest_count",
    "room_count",
    "nights",
    "meal_plan",
    "advance_booking_days",
    "price_per_room_per_night_inr",
    "taxes_inr",
    "provider",
    "source",
    "observed_at",
    "availability_status",
)


@dataclass(frozen=True)
class ValidationIssue:
    """A single dataset validation problem."""

    dataset: str
    row: int | None
    column: str | None
    code: str
    message: str

    def __str__(self) -> str:
        location = f"row {self.row}" if self.row is not None else "file"
        if self.column:
            location = f"{location}, {self.column}"
        return f"{location}: [{self.code}] {self.message}"


@dataclass
class ValidationReport:
    """Collected validation results for one dataset."""

    dataset: str
    row_count: int = 0
    issues: list[ValidationIssue] = field(default_factory=list)

    @property
    def is_valid(self) -> bool:
        return not self.issues

    def add(
        self,
        code: str,
        message: str,
        *,
        row: int | None = None,
        column: str | None = None,
    ) -> None:
        self.issues.append(
            ValidationIssue(
                dataset=self.dataset,
                row=row,
                column=column,
                code=code,
                message=message,
            )
        )

    def summary(self, max_issues: int = 20) -> str:
        status = "valid" if self.is_valid else f"{len(self.issues)} issue(s)"
        header = f"{self.dataset}: {status} ({self.row_count} rows)"
        if self.is_valid:
            return header

        lines = [header]
        for issue in self.issues[:max_issues]:
            lines.append(f"  - {issue}")
        remaining = len(self.issues) - max_issues
        if remaining > 0:
            lines.append(f"  ... {remaining} more issue(s)")
        return "\n".join(lines)

    def raise_if_invalid(self) -> None:
        if not self.is_valid:
            raise DatasetValidationError(self)


class DatasetValidationError(ValueError):
    """Raised when a dataset validation report contains errors."""

    def __init__(self, report: ValidationReport):
        self.report = report
        super().__init__(report.summary())


def _coerce_frame(frame: pd.DataFrame) -> pd.DataFrame:
    """Normalize all cells to trimmed strings for consistent validation."""
    result = frame.copy()
    for column in result.columns:
        result[column] = result[column].map(
            lambda value: "" if pd.isna(value) else str(value).strip()
        )
    return result.reset_index(drop=True)


def _check_columns(
    frame: pd.DataFrame,
    expected_columns: Iterable[str],
    report: ValidationReport,
) -> bool:
    expected = list(expected_columns)
    missing = [column for column in expected if column not in frame.columns]
    unexpected = [column for column in frame.columns if column not in expected]
    if missing:
        report.add(
            "missing_columns",
            f"missing required columns: {', '.join(missing)}",
        )
    if unexpected:
        report.add(
            "unexpected_columns",
            f"unexpected columns: {', '.join(unexpected)}",
        )
    return not missing and not unexpected


def _read_csv(path: Path, report: ValidationReport) -> pd.DataFrame | None:
    if not path.is_file():
        report.add("file_not_found", f"file does not exist: {path}")
        return None
    try:
        return pd.read_csv(path, dtype=str, keep_default_na=False)
    except pd.errors.EmptyDataError:
        report.add("empty_file", f"file is empty: {path}")
    except (pd.errors.ParserError, UnicodeDecodeError) as exc:
        report.add("invalid_csv", f"could not parse {path}: {exc}")
    return None


def _parse_date(value: str) -> date | None:
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        return None


def _parse_timestamp(value: str) -> datetime | None:
    if not value or len(value) <= 10:
        return None
    text = value
    if text.endswith("Z"):
        text = f"{text[:-1]}+00:00"
    try:
        return datetime.fromisoformat(text)
    except ValueError:
        return None


def _parse_int(value: str) -> int | None:
    if value == "":
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _parse_float(value: str) -> float | None:
    if value == "":
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def _parse_bool(value: str) -> bool | None:
    return {
        "1": True,
        "true": True,
        "yes": True,
        "0": False,
        "false": False,
        "no": False,
    }.get(value.strip().lower())


def _check_required(
    row: Mapping[str, str],
    required: Iterable[str],
    report: ValidationReport,
    row_number: int,
) -> None:
    for column in required:
        if row[column] == "":
            report.add(
                "missing_required",
                f"{column} is required",
                row=row_number,
                column=column,
            )


def _check_destination(
    value: str,
    valid_destinations: Collection[str],
    report: ValidationReport,
    row_number: int,
) -> None:
    if value and value not in valid_destinations:
        report.add(
            "invalid_destination",
            f"unsupported destination: {value!r}",
            row=row_number,
            column="destination",
        )


def _check_date_and_month(
    row: Mapping[str, str],
    report: ValidationReport,
    row_number: int,
) -> None:
    travel_date = _parse_date(row["travel_date"])
    if travel_date is None:
        report.add(
            "invalid_date",
            "travel_date must be a valid ISO date (YYYY-MM-DD)",
            row=row_number,
            column="travel_date",
        )

    travel_month = _parse_int(row["travel_month"])
    if travel_month is None or not 1 <= travel_month <= 12:
        report.add(
            "invalid_travel_month",
            "travel_month must be an integer from 1 to 12",
            row=row_number,
            column="travel_month",
        )
    elif travel_date is not None and travel_month != travel_date.month:
        report.add(
            "travel_month_mismatch",
            f"travel_month {travel_month} does not match travel_date {row['travel_date']}",
            row=row_number,
            column="travel_month",
        )


def _check_season(
    value: str, report: ValidationReport, row_number: int
) -> None:
    if value and value.lower() not in SEASONS:
        report.add(
            "invalid_season",
            f"season must be one of: {', '.join(sorted(SEASONS))}",
            row=row_number,
            column="season",
        )


def _check_weekend(
    value: str, report: ValidationReport, row_number: int
) -> None:
    if _parse_bool(value) is None:
        report.add(
            "invalid_is_weekend",
            "is_weekend must be one of: 0, 1, true, false, yes, no",
            row=row_number,
            column="is_weekend",
        )


def _check_observed_at(
    value: str, report: ValidationReport, row_number: int
) -> None:
    if value and _parse_timestamp(value) is None:
        report.add(
            "invalid_observed_at",
            "observed_at must be an ISO-8601 timestamp with date and time",
            row=row_number,
            column="observed_at",
        )


def _check_availability(
    value: str, report: ValidationReport, row_number: int
) -> None:
    if value and value.lower() not in AVAILABILITY_STATUSES:
        report.add(
            "invalid_availability_status",
            "availability_status must be one of: "
            + ", ".join(sorted(AVAILABILITY_STATUSES)),
            row=row_number,
            column="availability_status",
        )


def _check_duplicate_observation_ids(
    frame: pd.DataFrame, report: ValidationReport
) -> None:
    duplicated = frame["observation_id"].duplicated(keep=False)
    for position in frame.index[duplicated & frame["observation_id"].ne("")]:
        report.add(
            "duplicate_observation_id",
            f"duplicate observation_id: {frame.at[position, 'observation_id']!r}",
            row=int(position) + 2,
            column="observation_id",
        )


def validate_transport_frame(
    frame: pd.DataFrame,
    *,
    valid_destinations: Collection[str] | None = None,
    report: ValidationReport | None = None,
) -> ValidationReport:
    """Validate a transport observation DataFrame."""
    report = report or ValidationReport("transport_prices")
    data = _coerce_frame(frame)
    report.row_count = len(data)

    if not _check_columns(data, TRANSPORT_COLUMNS, report):
        return report

    destinations = (
        frozenset(valid_destinations)
        if valid_destinations is not None
        else DESTINATION_NAMES
    )
    _check_duplicate_observation_ids(data, report)

    for position, row in enumerate(data.to_dict("records"), start=2):
        _check_required(row, _TRANSPORT_REQUIRED, report, position)
        _check_destination(row["destination"], destinations, report, position)
        _check_date_and_month(row, report, position)
        _check_season(row["season"], report, position)
        _check_weekend(row["is_weekend"], report, position)
        _check_observed_at(row["observed_at"], report, position)
        _check_availability(row["availability_status"], report, position)

        mode = row["transport_mode"].lower()
        if mode and mode not in TRANSPORT_MODES:
            report.add(
                "unsupported_transport_mode",
                "transport_mode must be one of: bus, train, cab",
                row=position,
                column="transport_mode",
            )

        basis = row["price_basis"].lower()
        if basis and basis not in PRICE_BASIS_VALUES:
            report.add(
                "invalid_price_basis",
                "price_basis must be per_person or per_vehicle",
                row=position,
                column="price_basis",
            )
        elif mode in TRANSPORT_PRICE_BASIS and basis != TRANSPORT_PRICE_BASIS[mode]:
            report.add(
                "incorrect_price_basis",
                f"{mode} must use price_basis {TRANSPORT_PRICE_BASIS[mode]!r}, got {basis!r}",
                row=position,
                column="price_basis",
            )

        if mode == "train" and row["train_class"] == "":
            report.add(
                "missing_required",
                "train_class is required for train observations",
                row=position,
                column="train_class",
            )
        if mode in {"bus", "cab"} and row["vehicle_category"] == "":
            report.add(
                "missing_required",
                "vehicle_category is required for bus and cab observations",
                row=position,
                column="vehicle_category",
            )

        distance = _parse_float(row["distance_km"])
        if distance is None or distance <= 0:
            report.add(
                "invalid_distance",
                "distance_km must be a positive number",
                row=position,
                column="distance_km",
            )

        group_size = _parse_int(row["group_size"])
        if group_size is None or group_size <= 0:
            report.add(
                "invalid_group_size",
                "group_size must be a positive integer",
                row=position,
                column="group_size",
            )

        advance_days = _parse_int(row["advance_booking_days"])
        if advance_days is None or advance_days < 0:
            report.add(
                "invalid_advance_booking_days",
                "advance_booking_days must be a non-negative integer",
                row=position,
                column="advance_booking_days",
            )

        price = _parse_float(row["price_inr"])
        if price is None or price <= 0:
            report.add(
                "invalid_price",
                "price_inr must be a positive plain number in INR",
                row=position,
                column="price_inr",
            )

    return report


def validate_accommodation_frame(
    frame: pd.DataFrame,
    *,
    valid_destinations: Collection[str] | None = None,
    report: ValidationReport | None = None,
) -> ValidationReport:
    """Validate an accommodation observation DataFrame."""
    report = report or ValidationReport("accommodation_prices")
    data = _coerce_frame(frame)
    report.row_count = len(data)

    if not _check_columns(data, ACCOMMODATION_COLUMNS, report):
        return report

    destinations = (
        frozenset(valid_destinations)
        if valid_destinations is not None
        else DESTINATION_NAMES
    )
    _check_duplicate_observation_ids(data, report)

    for position, row in enumerate(data.to_dict("records"), start=2):
        _check_required(row, _ACCOMMODATION_REQUIRED, report, position)
        _check_destination(row["destination"], destinations, report, position)
        _check_date_and_month(row, report, position)
        _check_season(row["season"], report, position)
        _check_weekend(row["is_weekend"], report, position)
        _check_observed_at(row["observed_at"], report, position)
        _check_availability(row["availability_status"], report, position)

        for column, code, label in (
            ("guest_count", "invalid_guest_count", "guest_count"),
            ("room_count", "invalid_room_count", "room_count"),
            ("nights", "invalid_nights", "nights"),
        ):
            value = _parse_int(row[column])
            if value is None or value <= 0:
                report.add(
                    code,
                    f"{label} must be a positive integer",
                    row=position,
                    column=column,
                )

        advance_days = _parse_int(row["advance_booking_days"])
        if advance_days is None or advance_days < 0:
            report.add(
                "invalid_advance_booking_days",
                "advance_booking_days must be a non-negative integer",
                row=position,
                column="advance_booking_days",
            )

        meal_plan = row["meal_plan"].lower()
        if meal_plan and meal_plan not in MEAL_PLANS:
            report.add(
                "invalid_meal_plan",
                "meal_plan must be one of: " + ", ".join(sorted(MEAL_PLANS)),
                row=position,
                column="meal_plan",
            )

        price = _parse_float(row["price_per_room_per_night_inr"])
        if price is None or price <= 0:
            report.add(
                "invalid_price",
                "price_per_room_per_night_inr must be a positive plain number in INR",
                row=position,
                column="price_per_room_per_night_inr",
            )

        taxes = _parse_float(row["taxes_inr"])
        if taxes is None or taxes < 0:
            report.add(
                "invalid_taxes",
                "taxes_inr must be a non-negative plain number in INR",
                row=position,
                column="taxes_inr",
            )

    return report


def validate_destinations_frame(
    frame: pd.DataFrame,
    *,
    report: ValidationReport | None = None,
) -> ValidationReport:
    """Validate destination metadata, including all nine supported destinations."""
    report = report or ValidationReport("destinations")
    data = _coerce_frame(frame)
    report.row_count = len(data)

    if not _check_columns(data, DESTINATION_COLUMNS, report):
        return report

    duplicated_ids = data["destination_id"].duplicated(keep=False)
    for position in data.index[duplicated_ids & data["destination_id"].ne("")]:
        report.add(
            "duplicate_destination_id",
            f"duplicate destination_id: {data.at[position, 'destination_id']!r}",
            row=int(position) + 2,
            column="destination_id",
        )

    duplicated_names = data["destination_name"].duplicated(keep=False)
    for position in data.index[duplicated_names & data["destination_name"].ne("")]:
        report.add(
            "duplicate_destination_name",
            f"duplicate destination_name: {data.at[position, 'destination_name']!r}",
            row=int(position) + 2,
            column="destination_name",
        )

    seen_names: set[str] = set()
    for position, row in enumerate(data.to_dict("records"), start=2):
        _check_required(row, DESTINATION_COLUMNS, report, position)

        if row["destination_id"] and not _DESTINATION_ID_PATTERN.fullmatch(
            row["destination_id"]
        ):
            report.add(
                "invalid_destination_id",
                "destination_id must contain only lowercase letters, digits, or underscores",
                row=position,
                column="destination_id",
            )

        name = row["destination_name"]
        if name:
            seen_names.add(name)
            if name not in DESTINATION_NAMES:
                report.add(
                    "invalid_destination",
                    f"unsupported destination: {name!r}",
                    row=position,
                    column="destination_name",
                )
            else:
                expected_state = DESTINATION_STATES[name]
                if row["state"] != expected_state:
                    report.add(
                        "destination_state_mismatch",
                        f"{name} must be in {expected_state!r}, got {row['state']!r}",
                        row=position,
                        column="state",
                    )

        latitude = _parse_float(row["latitude"])
        if latitude is None or not -90 <= latitude <= 90:
            report.add(
                "invalid_latitude",
                "latitude must be a number between -90 and 90",
                row=position,
                column="latitude",
            )

        longitude = _parse_float(row["longitude"])
        if longitude is None or not -180 <= longitude <= 180:
            report.add(
                "invalid_longitude",
                "longitude must be a number between -180 and 180",
                row=position,
                column="longitude",
            )

        seasons = [
            token.strip().lower()
            for token in re.split(r"[,;]", row["common_travel_seasons"])
            if token.strip()
        ]
        if not seasons:
            report.add(
                "missing_travel_seasons",
                "common_travel_seasons must contain at least one season",
                row=position,
                column="common_travel_seasons",
            )
        else:
            unknown_seasons = [season for season in seasons if season not in SEASONS]
            if unknown_seasons:
                report.add(
                    "invalid_season",
                    f"unsupported seasons: {', '.join(sorted(set(unknown_seasons)))}",
                    row=position,
                    column="common_travel_seasons",
                )

    missing = sorted(DESTINATION_NAMES - seen_names)
    if missing:
        report.add(
            "missing_destinations",
            f"missing supported destinations: {', '.join(missing)}",
        )
    unknown = sorted(seen_names - DESTINATION_NAMES)
    if unknown:
        report.add(
            "unknown_destinations",
            f"unsupported destinations present: {', '.join(unknown)}",
        )
    if len(data) != len(DESTINATION_NAMES):
        report.add(
            "invalid_destination_count",
            f"expected {len(DESTINATION_NAMES)} destination records, got {len(data)}",
        )

    return report


def validate_transport_csv(
    path: str | Path,
    *,
    valid_destinations: Collection[str] | None = None,
) -> ValidationReport:
    """Read and validate a transport CSV file."""
    report = ValidationReport("transport_prices")
    frame = _read_csv(Path(path), report)
    if frame is None:
        return report
    return validate_transport_frame(
        frame, valid_destinations=valid_destinations, report=report
    )


def validate_accommodation_csv(
    path: str | Path,
    *,
    valid_destinations: Collection[str] | None = None,
) -> ValidationReport:
    """Read and validate an accommodation CSV file."""
    report = ValidationReport("accommodation_prices")
    frame = _read_csv(Path(path), report)
    if frame is None:
        return report
    return validate_accommodation_frame(
        frame, valid_destinations=valid_destinations, report=report
    )


def validate_destinations_csv(path: str | Path) -> ValidationReport:
    """Read and validate a destination metadata CSV file."""
    report = ValidationReport("destinations")
    frame = _read_csv(Path(path), report)
    if frame is None:
        return report
    return validate_destinations_frame(frame, report=report)


def validate_raw_directory(raw_dir: str | Path) -> dict[str, ValidationReport]:
    """Validate the three canonical raw dataset files in ``raw_dir``."""
    directory = Path(raw_dir)
    reports: dict[str, ValidationReport] = {}

    destinations = validate_destinations_csv(directory / "destinations.csv")
    reports["destinations"] = destinations

    valid_destinations = DESTINATION_NAMES if destinations.is_valid else None
    reports["transport_prices"] = validate_transport_csv(
        directory / "transport_prices.csv",
        valid_destinations=valid_destinations,
    )
    reports["accommodation_prices"] = validate_accommodation_csv(
        directory / "accommodation_prices.csv",
        valid_destinations=valid_destinations,
    )
    return reports


def main(argv: list[str] | None = None) -> int:
    """Validate a raw dataset directory from the command line."""
    parser = argparse.ArgumentParser(
        description="Validate PackVote ML raw datasets."
    )
    parser.add_argument(
        "raw_dir",
        nargs="?",
        default="datasets/raw",
        help="directory containing destinations.csv, transport_prices.csv, "
        "and accommodation_prices.csv (default: datasets/raw)",
    )
    args = parser.parse_args(argv)

    reports = validate_raw_directory(args.raw_dir)
    for report in reports.values():
        print(report.summary())

    return 0 if all(report.is_valid for report in reports.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
