"""Shared validation rules for every collection layer.

Validation is pure: these functions never read, write, or mutate datasets.
An empty error list means the record satisfies the shared contract.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Iterable, Mapping

from ..config.destinations import normalize_destination
from ..schemas.common import COMMON_REQUIRED_FIELDS


def is_blank(value: Any) -> bool:
    """Return ``True`` for ``None`` or whitespace-only strings."""
    if value is None:
        return True
    if isinstance(value, str):
        return not value.strip()
    return False


def _dedupe(messages: Iterable[str]) -> list[str]:
    seen: set[str] = set()
    ordered: list[str] = []
    for message in messages:
        if message not in seen:
            seen.add(message)
            ordered.append(message)
    return ordered


def validate_required_fields(
    record: Mapping[str, Any], required_fields: Iterable[str]
) -> list[str]:
    """Report every required field that is absent or blank."""
    return [
        f"missing required field: {field}"
        for field in required_fields
        if field not in record or is_blank(record.get(field))
    ]


def validate_destination(value: Any) -> list[str]:
    """Reject anything outside the nine approved destinations."""
    if is_blank(value):
        return ["missing destination"]
    if normalize_destination(value) is None:
        return [f"destination not in approved list: {value!r}"]
    return []


def validate_price(value: Any) -> list[str]:
    """Require a finite, positive numeric INR amount."""
    if is_blank(value):
        return ["missing price_inr"]
    if isinstance(value, bool):
        return ["price_inr must be a number, not a boolean"]
    try:
        amount = float(value)
    except (TypeError, ValueError):
        return ["price_inr must be numeric"]
    if amount != amount or amount in (float("inf"), float("-inf")):
        return ["price_inr must be a finite number"]
    if amount <= 0:
        return ["price_inr must be greater than zero"]
    return []


def validate_price_basis(value: Any, allowed: Iterable[str]) -> list[str]:
    """Require an explicit price basis from the layer's allowed set."""
    allowed = tuple(allowed)
    if is_blank(value):
        return ["missing price_basis"]
    if value not in allowed:
        joined = ", ".join(allowed)
        return [f"price_basis must be one of: {joined}"]
    return []


def validate_source(record: Mapping[str, Any]) -> list[str]:
    """Require a named source and a URL or dataset reference."""
    errors: list[str] = []
    if is_blank(record.get("source_name")):
        errors.append("missing source_name")
    if is_blank(record.get("source_url")):
        errors.append("missing source_url")
    return errors


def validate_observation_timestamp(value: Any) -> list[str]:
    """Require an ISO-8601 date or datetime string."""
    if is_blank(value):
        return ["missing observation_timestamp"]
    try:
        datetime.fromisoformat(str(value))
    except ValueError:
        return ["observation_timestamp must be an ISO-8601 date or datetime"]
    return []


def validate_common_record(
    record: Any, price_bases: Iterable[str]
) -> list[str]:
    """Validate the fields shared by all three layers."""
    if not isinstance(record, Mapping):
        return ["record must be a mapping of field names to values"]
    errors: list[str] = []
    errors.extend(validate_required_fields(record, COMMON_REQUIRED_FIELDS))
    errors.extend(validate_destination(record.get("destination")))
    errors.extend(validate_price(record.get("price_inr")))
    errors.extend(validate_price_basis(record.get("price_basis"), price_bases))
    errors.extend(validate_source(record))
    errors.extend(validate_observation_timestamp(record.get("observation_timestamp")))
    return _dedupe(errors)
