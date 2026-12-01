"""Accommodation-specific validation."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Mapping

from ..schemas.accommodation import PRICE_BASES, REQUIRED_FIELDS
from .common_validator import (
    _dedupe,
    is_blank,
    validate_common_record,
    validate_required_fields,
)


def _positive_int_error(record: Mapping[str, Any], field: str, minimum: int = 1) -> list[str]:
    value = record.get(field)
    if is_blank(value):
        return []
    if isinstance(value, bool):
        return [f"{field} must be a whole number"]
    try:
        number = int(str(value).strip())
    except (TypeError, ValueError):
        return [f"{field} must be a whole number"]
    if number < minimum:
        return [f"{field} must be at least {minimum}"]
    return []


def _parse_date(value: Any) -> datetime | None:
    if is_blank(value):
        return None
    try:
        return datetime.fromisoformat(str(value).strip())
    except ValueError:
        return None


def _date_format_errors(record: Mapping[str, Any]) -> list[str]:
    errors: list[str] = []
    for field in ("check_in_date", "check_out_date"):
        value = record.get(field)
        if is_blank(value):
            continue
        if _parse_date(value) is None:
            errors.append(f"{field} must be an ISO-8601 date")
    return errors


def _stay_order_errors(record: Mapping[str, Any]) -> list[str]:
    check_in = _parse_date(record.get("check_in_date"))
    check_out = _parse_date(record.get("check_out_date"))
    if check_in is None or check_out is None:
        return []
    if check_out <= check_in:
        return ["check_out_date must be after check_in_date"]
    return []


def validate_accommodation_record(record: Any) -> list[str]:
    """Return every validation error for an accommodation record."""
    errors = validate_common_record(record, PRICE_BASES)
    if not isinstance(record, Mapping):
        return errors
    errors.extend(validate_required_fields(record, REQUIRED_FIELDS))
    errors.extend(_positive_int_error(record, "guest_capacity"))
    errors.extend(_positive_int_error(record, "nights"))
    errors.extend(_date_format_errors(record))
    errors.extend(_stay_order_errors(record))
    return _dedupe(errors)
