"""Feature specifications for PackVote cost models.

Each transport mode has its own specification and target unit. Bus and train prices are
per person; cab prices are per vehicle. Accommodation prices are per room per night.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class TransportFeatureSpec:
    mode: str
    price_basis: str
    target: str
    target_unit: str
    categorical_features: tuple[str, ...]
    numerical_features: tuple[str, ...]

    @property
    def feature_columns(self) -> tuple[str, ...]:
        return self.categorical_features + self.numerical_features

    @property
    def required_columns(self) -> tuple[str, ...]:
        return self.feature_columns + ("transport_mode", "price_basis")


@dataclass(frozen=True)
class AccommodationFeatureSpec:
    target: str
    target_unit: str
    categorical_features: tuple[str, ...]
    numerical_features: tuple[str, ...]

    @property
    def feature_columns(self) -> tuple[str, ...]:
        return self.categorical_features + self.numerical_features

    @property
    def required_columns(self) -> tuple[str, ...]:
        return self.feature_columns


BUS_SPEC = TransportFeatureSpec(
    mode="bus",
    price_basis="per_person",
    target="price_inr",
    target_unit="per_person",
    categorical_features=(
        "origin_city",
        "origin_state",
        "destination",
        "season",
        "is_weekend",
        "vehicle_category",
    ),
    numerical_features=(
        "distance_km",
        "travel_month",
        "group_size",
        "advance_booking_days",
    ),
)

TRAIN_SPEC = TransportFeatureSpec(
    mode="train",
    price_basis="per_person",
    target="price_inr",
    target_unit="per_person",
    categorical_features=(
        "origin_city",
        "origin_state",
        "destination",
        "season",
        "is_weekend",
        "train_class",
    ),
    numerical_features=(
        "distance_km",
        "travel_month",
        "group_size",
        "advance_booking_days",
    ),
)

CAB_SPEC = TransportFeatureSpec(
    mode="cab",
    price_basis="per_vehicle",
    target="price_inr",
    target_unit="per_vehicle",
    categorical_features=(
        "origin_city",
        "origin_state",
        "destination",
        "season",
        "is_weekend",
        "vehicle_category",
    ),
    numerical_features=(
        "distance_km",
        "travel_month",
        "group_size",
        "advance_booking_days",
    ),
)

TRANSPORT_SPECS = {
    BUS_SPEC.mode: BUS_SPEC,
    TRAIN_SPEC.mode: TRAIN_SPEC,
    CAB_SPEC.mode: CAB_SPEC,
}

ACCOMMODATION_SPEC = AccommodationFeatureSpec(
    target="price_per_room_per_night_inr",
    target_unit="per_room_per_night",
    categorical_features=(
        "destination",
        "accommodation_type",
        "season",
        "is_weekend",
        "accommodation_category",
        "meal_plan",
    ),
    numerical_features=(
        "travel_month",
        "guest_count",
        "room_count",
        "nights",
        "advance_booking_days",
    ),
)


def get_transport_spec(mode: str) -> TransportFeatureSpec:
    """Return the feature specification for a supported transport mode."""
    key = mode.strip().lower()
    if key not in TRANSPORT_SPECS:
        supported = ", ".join(sorted(TRANSPORT_SPECS))
        raise ValueError(
            f"unsupported transport mode {mode!r}; expected one of: {supported}"
        )
    return TRANSPORT_SPECS[key]
