"""Canonical column names and allowed values for PackVote ML datasets."""

from __future__ import annotations

TRANSPORT_COLUMNS = [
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
    "vehicle_category",
    "train_class",
    "advance_booking_days",
    "price_inr",
    "price_basis",
    "provider",
    "source",
    "observed_at",
    "availability_status",
]

ACCOMMODATION_COLUMNS = [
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
]

DESTINATION_COLUMNS = [
    "destination_id",
    "destination_name",
    "state",
    "latitude",
    "longitude",
    "destination_category",
    "common_travel_seasons",
]

TRANSPORT_MODES = frozenset({"bus", "train", "cab"})

TRANSPORT_PRICE_BASIS = {
    "bus": "per_person",
    "train": "per_person",
    "cab": "per_vehicle",
}

PRICE_BASIS_VALUES = frozenset(TRANSPORT_PRICE_BASIS.values())

AVAILABILITY_STATUSES = frozenset(
    {"available", "limited", "sold_out", "unavailable", "unknown"}
)

SEASONS = frozenset(
    {"winter", "spring", "summer", "monsoon", "autumn", "post_monsoon", "all_year"}
)

MEAL_PLANS = frozenset({"room_only", "breakfast", "half_board", "full_board"})
