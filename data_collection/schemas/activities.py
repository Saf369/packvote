"""Canonical activities record schema."""

from __future__ import annotations

from .common import LayerSchema

FIELDS: tuple[str, ...] = (
    "activity_name",
    "destination",
    "activity_category",
    "duration",
    "season_or_month",
    "price_inr",
    "price_basis",
    "included_items",
    "operator_or_venue",
    "source_name",
    "source_url",
    "observation_timestamp",
)

REQUIRED_FIELDS: tuple[str, ...] = (
    "activity_name",
    "destination",
    "price_inr",
    "price_basis",
    "operator_or_venue",
    "source_name",
    "source_url",
    "observation_timestamp",
)

PRICE_BASES: tuple[str, ...] = ("per_person", "per_group")

SCHEMA = LayerSchema(
    layer="activities",
    fields=FIELDS,
    required_fields=REQUIRED_FIELDS,
    price_bases=PRICE_BASES,
)
