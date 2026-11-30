"""Preprocessing pipeline tests for transport and accommodation models."""

from __future__ import annotations

import numpy as np
import pytest

from packvote_ml.features.pipelines import (
    build_accommodation_pipeline,
    build_transport_pipeline,
)
from packvote_ml.features.schema import FeatureSchemaError
from packvote_ml.features.specs import ACCOMMODATION_SPEC, BUS_SPEC
from packvote_ml.features.splitting import (
    split_accommodation_train_test,
    split_transport_train_test,
)

MODES = ("bus", "train", "cab")


def _transform(pipeline, frame):
    return pipeline.fit(frame).transform(frame)


def _assert_finite(output) -> None:
    assert output.size > 0
    assert np.isfinite(np.asarray(output, dtype=float)).all()


@pytest.mark.parametrize("mode", MODES)
def test_transport_pipeline_fits_and_transforms(
    mode: str, transport_frame_factory
) -> None:
    frame = transport_frame_factory(mode)
    pipeline = build_transport_pipeline(mode)
    output = _transform(pipeline, frame)
    assert output.shape[0] == len(frame)
    assert output.shape[1] > 0
    _assert_finite(output)


@pytest.mark.parametrize("mode", MODES)
def test_transport_pipeline_handles_missing_values(
    mode: str, transport_frame_factory
) -> None:
    frame = transport_frame_factory(mode)
    frame.loc[0, "distance_km"] = np.nan
    frame.loc[1, "group_size"] = np.nan
    frame.loc[2, "origin_city"] = None
    frame.loc[3, "is_weekend"] = None

    pipeline = build_transport_pipeline(mode)
    output = _transform(pipeline, frame)
    assert output.shape[0] == len(frame)
    _assert_finite(output)


@pytest.mark.parametrize("mode", MODES)
def test_transport_pipeline_ignores_unknown_categories(
    mode: str, transport_frame_factory
) -> None:
    frame = transport_frame_factory(mode)
    pipeline = build_transport_pipeline(mode)
    fitted_width = pipeline.fit(frame).transform(frame).shape[1]

    unseen = frame.copy()
    unseen["origin_city"] = "Atlantis City"
    unseen["origin_state"] = "Atlantis"
    unseen["destination"] = "Atlantis"
    unseen["season"] = "volcano"
    if mode == "train":
        unseen["train_class"] = "luxury"
    else:
        unseen["vehicle_category"] = "flying_carpet"

    output = pipeline.transform(unseen)
    assert output.shape == (len(unseen), fitted_width)
    _assert_finite(output)


@pytest.mark.parametrize("mode", MODES)
def test_transport_pipeline_drops_non_feature_columns(
    mode: str, transport_frame_factory
) -> None:
    frame = transport_frame_factory(mode)
    with_extras = frame.assign(
        provider="TEST_FIXTURE",
        source="SYNTHETIC / PIPELINE TEST ONLY",
        notes="not a feature",
    )

    plain = build_transport_pipeline(mode).fit(frame).transform(frame)
    extended = (
        build_transport_pipeline(mode).fit(with_extras).transform(with_extras)
    )
    assert plain.shape == extended.shape


@pytest.mark.parametrize("mode", MODES)
def test_transport_pipeline_accepts_numeric_strings(
    mode: str, transport_frame_factory
) -> None:
    frame = transport_frame_factory(mode)
    for column in ("distance_km", "travel_month", "group_size", "advance_booking_days"):
        frame[column] = frame[column].astype(str)

    output = _transform(build_transport_pipeline(mode), frame)
    assert output.shape[0] == len(frame)
    _assert_finite(output)


def test_transport_pipeline_rejects_wrong_mode(transport_frame_factory) -> None:
    frame = transport_frame_factory("train")
    with pytest.raises(FeatureSchemaError, match="transport_mode"):
        build_transport_pipeline("bus").fit(frame)


def test_transport_pipeline_rejects_missing_column(transport_frame_factory) -> None:
    frame = transport_frame_factory("cab").drop(columns=["vehicle_category"])
    with pytest.raises(FeatureSchemaError, match="missing required feature columns"):
        build_transport_pipeline("cab").fit(frame)


@pytest.mark.parametrize("mode", MODES)
def test_transport_pipeline_validates_schema_at_inference(
    mode: str, transport_frame_factory
) -> None:
    frame = transport_frame_factory(mode)
    pipeline = build_transport_pipeline(mode).fit(frame)

    with pytest.raises(FeatureSchemaError, match="missing required feature columns"):
        pipeline.transform(frame.drop(columns=["distance_km"]))


@pytest.mark.parametrize("mode", MODES)
def test_transport_pipeline_fits_on_grouped_split(
    mode: str, transport_frame_factory
) -> None:
    frame = transport_frame_factory(mode, rows=24)
    train, test = split_transport_train_test(frame)

    pipeline = build_transport_pipeline(mode)
    pipeline.fit(train)
    output = pipeline.transform(test)

    assert output.shape[0] == len(test)
    _assert_finite(output)


def test_transport_pipeline_drops_target_column(transport_frame_factory) -> None:
    frame = transport_frame_factory("bus")
    without_target = frame.drop(columns=["price_inr"])

    with_target = build_transport_pipeline("bus").fit(frame).transform(frame)
    without = (
        build_transport_pipeline("bus")
        .fit(without_target)
        .transform(without_target)
    )
    assert with_target.shape == without.shape


def test_transport_pipelines_are_configured_per_mode() -> None:
    bus = build_transport_pipeline("bus")
    train = build_transport_pipeline("train")
    cab = build_transport_pipeline("cab")

    assert bus.named_steps["schema"].single_value_columns == {
        "transport_mode": "bus",
        "price_basis": "per_person",
    }
    assert train.named_steps["schema"].single_value_columns == {
        "transport_mode": "train",
        "price_basis": "per_person",
    }
    assert cab.named_steps["schema"].single_value_columns == {
        "transport_mode": "cab",
        "price_basis": "per_vehicle",
    }


def test_numeric_preprocessing_is_fit_only_on_training_data(
    transport_frame_factory,
) -> None:
    train = transport_frame_factory("bus", rows=3)
    train["distance_km"] = [100.0, 200.0, 300.0]

    pipeline = build_transport_pipeline("bus")
    pipeline.fit(train)

    columns = pipeline.named_steps["columns"]
    numeric = columns.named_transformers_["num"]
    imputer = numeric.named_steps["impute"]
    scaler = numeric.named_steps["scale"]

    # distance_km is the first numerical feature.
    assert float(imputer.statistics_[0]) == pytest.approx(200.0)
    assert float(scaler.mean_[0]) == pytest.approx(200.0)

    test = train.copy()
    test["distance_km"] = [10_000.0, 10_001.0, 10_002.0]
    output = pipeline.transform(test)

    categorical = columns.named_transformers_["cat"].named_steps["encode"]
    categorical_width = sum(len(values) for values in categorical.categories_)
    scaled_distance = np.asarray(output)[:, categorical_width]
    assert scaled_distance.min() > 10


def test_categorical_encoding_is_fit_only_on_training_data(
    transport_frame_factory,
) -> None:
    train = transport_frame_factory("bus", rows=4)
    train["destination"] = ["Goa", "Manali", "Goa", "Manali"]

    pipeline = build_transport_pipeline("bus")
    pipeline.fit(train)

    categorical = pipeline.named_steps["columns"].named_transformers_[
        "cat"
    ].named_steps["encode"]
    destination_index = list(BUS_SPEC.categorical_features).index("destination")
    assert list(categorical.categories_[destination_index]) == ["Goa", "Manali"]

    test = train.copy()
    test["destination"] = "Ooty"
    output = pipeline.transform(test)
    assert output.shape[0] == len(test)
    _assert_finite(output)


def test_accommodation_pipeline_fits_and_transforms(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory()
    output = _transform(build_accommodation_pipeline(), frame)
    assert output.shape[0] == len(frame)
    _assert_finite(output)


def test_accommodation_pipeline_handles_missing_values(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory()
    frame.loc[0, "room_count"] = np.nan
    frame.loc[1, "meal_plan"] = None
    frame.loc[2, "accommodation_category"] = None
    frame.loc[3, "nights"] = np.nan

    output = _transform(build_accommodation_pipeline(), frame)
    assert output.shape[0] == len(frame)
    _assert_finite(output)


def test_accommodation_pipeline_ignores_unknown_categories(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory()
    pipeline = build_accommodation_pipeline()
    fitted_width = pipeline.fit(frame).transform(frame).shape[1]

    unseen = frame.copy()
    unseen["destination"] = "Atlantis"
    unseen["accommodation_type"] = "space_hotel"
    unseen["accommodation_category"] = "ultra_luxury"
    unseen["meal_plan"] = "all_day_buffet"
    unseen["season"] = "volcano"

    output = pipeline.transform(unseen)
    assert output.shape == (len(unseen), fitted_width)
    _assert_finite(output)


def test_accommodation_pipeline_drops_non_feature_columns(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory()
    with_extras = frame.assign(notes="not a feature")

    plain = build_accommodation_pipeline().fit(frame).transform(frame)
    extended = (
        build_accommodation_pipeline().fit(with_extras).transform(with_extras)
    )
    assert plain.shape == extended.shape


def test_accommodation_pipeline_rejects_missing_column(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory().drop(columns=["meal_plan"])
    with pytest.raises(FeatureSchemaError, match="missing required feature columns"):
        build_accommodation_pipeline().fit(frame)


def test_accommodation_pipeline_validates_schema_at_inference(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory()
    pipeline = build_accommodation_pipeline().fit(frame)

    with pytest.raises(FeatureSchemaError, match="missing required feature columns"):
        pipeline.transform(frame.drop(columns=["room_count"]))


def test_accommodation_pipeline_fits_on_grouped_split(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory(rows=24)
    train, test = split_accommodation_train_test(frame)

    pipeline = build_accommodation_pipeline()
    pipeline.fit(train)
    output = pipeline.transform(test)

    assert output.shape[0] == len(test)
    _assert_finite(output)


def test_accommodation_pipeline_drops_target_column(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory()
    without_target = frame.drop(columns=["price_per_room_per_night_inr"])

    with_target = (
        build_accommodation_pipeline().fit(frame).transform(frame)
    )
    without = (
        build_accommodation_pipeline()
        .fit(without_target)
        .transform(without_target)
    )
    assert with_target.shape == without.shape


def test_accommodation_spec_is_used_by_pipeline() -> None:
    schema = build_accommodation_pipeline().named_steps["schema"]
    assert tuple(schema.required_columns) == ACCOMMODATION_SPEC.required_columns
    assert tuple(schema.numeric_columns) == ACCOMMODATION_SPEC.numerical_features
