"""Food-specific validation."""

from __future__ import annotations

from typing import Any, Mapping

from ..schemas.food import PRICE_BASES, REQUIRED_FIELDS
from .common_validator import _dedupe, validate_common_record, validate_required_fields


def validate_food_record(record: Any) -> list[str]:
    """Return every validation error for a food record."""
    errors = validate_common_record(record, PRICE_BASES)
    if not isinstance(record, Mapping):
        return errors
    errors.extend(validate_required_fields(record, REQUIRED_FIELDS))
    return _dedupe(errors)
