"""Feature specification and schema validation tests."""

from __future__ import annotations

import pytest

from packvote_ml.features.schema import (
    FeatureSchemaError,
    validate_accommodation_features,
    validate_transport_features,
)
from packvote_ml.features.specs import (
    ACCOMMODATION_SPEC,
    BUS_SPEC,
    CAB_SPEC,
    TRAIN_SPEC,
    get_transport_spec,
)

MODES = ("bus", "train", "cab")


def test_transport_specs_keep_target_units_separate() -> None:
    assert BUS_SPEC.target_unit == TRAIN_SPEC.target_unit == "per_person"
    assert CAB_SPEC.target_unit == "per_vehicle"
    assert BUS_SPEC.price_basis == "per_person"
    assert TRAIN_SPEC.price_basis == "per_person"
    assert CAB_SPEC.price_basis == "per_vehicle"


def test_transport_specs_use_mode_specific_categories() -> None:
    assert "vehicle_category" in BUS_SPEC.categorical_features
    assert "train_class" not in BUS_SPEC.categorical_features
    assert "train_class" in TRAIN_SPEC.categorical_features
    assert "vehicle_category" not in TRAIN_SPEC.categorical_features
    assert "vehicle_category" in CAB_SPEC.categorical_features


def test_feature_columns_exclude_target_and_mode_columns() -> None:
    for spec in (BUS_SPEC, TRAIN_SPEC, CAB_SPEC, ACCOMMODATION_SPEC):
        assert spec.target not in spec.feature_columns
        assert "price_basis" not in spec.feature_columns
        assert "transport_mode" not in spec.feature_columns


def test_get_transport_spec_rejects_unsupported_mode() -> None:
    with pytest.raises(ValueError, match="unsupported transport mode"):
        get_transport_spec("flight")


@pytest.mark.parametrize("mode", MODES)
def test_validate_transport_features_returns_spec(
    mode: str, transport_frame_factory
) -> None:
    frame = transport_frame_factory(mode)
    spec = validate_transport_features(frame, mode)
    assert spec.mode == mode
    assert spec.target == "price_inr"


@pytest.mark.parametrize("mode", MODES)
def test_validate_transport_features_requires_target_when_asked(
    mode: str, transport_frame_factory
) -> None:
    frame = transport_frame_factory(mode)
    spec = validate_transport_features(frame, mode, require_target=True)
    assert spec.target == "price_inr"

    without_target = frame.drop(columns=["price_inr"])
    with pytest.raises(FeatureSchemaError, match="price_inr"):
        validate_transport_features(without_target, mode, require_target=True)


@pytest.mark.parametrize("mode", MODES)
def test_transport_schema_rejects_missing_column(
    mode: str, transport_frame_factory
) -> None:
    frame = transport_frame_factory(mode).drop(columns=["distance_km"])
    with pytest.raises(FeatureSchemaError, match="missing required feature columns"):
        validate_transport_features(frame, mode)


@pytest.mark.parametrize("mode", MODES)
def test_transport_schema_rejects_non_numeric_feature(
    mode: str, transport_frame_factory
) -> None:
    frame = transport_frame_factory(mode)
    frame["distance_km"] = frame["distance_km"].astype(str)
    frame.loc[0, "distance_km"] = "far"
    with pytest.raises(FeatureSchemaError, match="distance_km must be numeric"):
        validate_transport_features(frame, mode)


def test_transport_schema_rejects_wrong_mode(transport_frame_factory) -> None:
    frame = transport_frame_factory("bus")
    frame["transport_mode"] = "train"
    with pytest.raises(FeatureSchemaError, match="transport_mode"):
        validate_transport_features(frame, "bus")


def test_transport_schema_rejects_wrong_price_basis(transport_frame_factory) -> None:
    frame = transport_frame_factory("cab")
    frame["price_basis"] = "per_person"
    with pytest.raises(FeatureSchemaError, match="price_basis"):
        validate_transport_features(frame, "cab")


def test_transport_schema_rejects_missing_mode_value(transport_frame_factory) -> None:
    frame = transport_frame_factory("bus")
    frame.loc[0, "transport_mode"] = None
    with pytest.raises(FeatureSchemaError, match="must not contain missing values"):
        validate_transport_features(frame, "bus")


def test_transport_schema_rejects_empty_frame(transport_frame_factory) -> None:
    frame = transport_frame_factory("bus").iloc[0:0]
    with pytest.raises(FeatureSchemaError, match="at least one row"):
        validate_transport_features(frame, "bus")


def test_accommodation_schema_returns_spec(accommodation_frame_factory) -> None:
    frame = accommodation_frame_factory()
    spec = validate_accommodation_features(frame)
    assert spec.target == "price_per_room_per_night_inr"
    assert spec.target_unit == "per_room_per_night"


def test_accommodation_schema_requires_target_when_asked(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory()
    spec = validate_accommodation_features(frame, require_target=True)
    assert spec.target == "price_per_room_per_night_inr"

    without_target = frame.drop(columns=["price_per_room_per_night_inr"])
    with pytest.raises(FeatureSchemaError, match="price_per_room_per_night_inr"):
        validate_accommodation_features(without_target, require_target=True)


def test_accommodation_schema_rejects_missing_column(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory().drop(columns=["room_count"])
    with pytest.raises(FeatureSchemaError, match="missing required feature columns"):
        validate_accommodation_features(frame)


def test_accommodation_schema_rejects_non_numeric_feature(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory()
    frame["nights"] = frame["nights"].astype(str)
    frame.loc[0, "nights"] = "three"
    with pytest.raises(FeatureSchemaError, match="nights must be numeric"):
        validate_accommodation_features(frame)


def test_configuration_column_is_not_a_feature(accommodation_frame_factory) -> None:
    # travel_date is retained for grouping, not used as a model feature.
    frame = accommodation_frame_factory()
    spec = validate_accommodation_features(frame)
    assert "travel_date" not in spec.feature_columns
    assert "travel_date" in frame.columns
