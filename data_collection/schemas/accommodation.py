"""Canonical accommodation record schema."""

from __future__ import annotations

from .common import LayerSchema

FIELDS: tuple[str, ...] = (
    "property_name",
    "destination",
    "accommodation_category",
    "room_type",
    "guest_capacity",
    "check_in_date",
    "check_out_date",
    "nights",
    "price_inr",
    "price_basis",
    "meal_plan",
    "taxes_included",
    "availability",
    "source_name",
    "source_url",
    "observation_timestamp",
)

REQUIRED_FIELDS: tuple[str, ...] = (
    "property_name",
    "destination",
    "room_type",
    "check_in_date",
    "check_out_date",
    "nights",
    "price_inr",
    "price_basis",
    "taxes_included",
    "source_name",
    "source_url",
    "observation_timestamp",
)

PRICE_BASES: tuple[str, ...] = ("per_room_per_night", "total_booking")

SCHEMA = LayerSchema(
    layer="accommodation",
    fields=FIELDS,
    required_fields=REQUIRED_FIELDS,
    price_bases=PRICE_BASES,
)
