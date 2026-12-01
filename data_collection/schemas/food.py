"""Canonical food record schema."""

from __future__ import annotations

from .common import LayerSchema

FIELDS: tuple[str, ...] = (
    "restaurant_name",
    "destination",
    "restaurant_category",
    "cuisine",
    "meal_type",
    "item_name",
    "price_inr",
    "price_basis",
    "serving_description",
    "source_name",
    "source_url",
    "observation_timestamp",
)

REQUIRED_FIELDS: tuple[str, ...] = (
    "restaurant_name",
    "destination",
    "item_name",
    "price_inr",
    "price_basis",
    "source_name",
    "source_url",
    "observation_timestamp",
)

PRICE_BASES: tuple[str, ...] = ("per_item", "per_serving", "per_meal")

SCHEMA = LayerSchema(
    layer="food",
    fields=FIELDS,
    required_fields=REQUIRED_FIELDS,
    price_bases=PRICE_BASES,
)
