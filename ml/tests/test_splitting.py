"""Group-aware splitting and leakage-prevention tests."""

from __future__ import annotations

import pandas as pd
import pytest

from packvote_ml.features.splitting import (
    ACCOMMODATION_GROUP_COLUMNS,
    TRANSPORT_GROUP_COLUMNS,
    ObservationLeakageError,
    assert_no_group_overlap,
    build_group_key,
    group_train_test_split,
    split_accommodation_train_test,
    split_transport_train_test,
)


def test_transport_split_keeps_groups_disjoint(transport_frame_factory) -> None:
    frame = transport_frame_factory("bus", rows=24)
    train, test = split_transport_train_test(frame)

    assert not train.empty
    assert not test.empty
    assert len(train) + len(test) == len(frame)
    assert_no_group_overlap(train, test, TRANSPORT_GROUP_COLUMNS)


def test_accommodation_split_keeps_groups_disjoint(
    accommodation_frame_factory,
) -> None:
    frame = accommodation_frame_factory(rows=24)
    train, test = split_accommodation_train_test(frame)

    assert not train.empty
    assert not test.empty
    assert len(train) + len(test) == len(frame)
    assert_no_group_overlap(train, test, ACCOMMODATION_GROUP_COLUMNS)


def test_related_observations_stay_in_one_split(transport_frame_factory) -> None:
    base = transport_frame_factory("bus", rows=12)
    duplicated = base.assign(
        observation_id=base["observation_id"] + "-DUPLICATE"
    )
    frame = pd.concat([base, duplicated], ignore_index=True)

    train, test = split_transport_train_test(frame)
    train_groups = set(build_group_key(train, TRANSPORT_GROUP_COLUMNS))
    test_groups = set(build_group_key(test, TRANSPORT_GROUP_COLUMNS))

    assert train_groups.isdisjoint(test_groups)
    for group in set(build_group_key(frame, TRANSPORT_GROUP_COLUMNS)):
        in_train = group in train_groups
        in_test = group in test_groups
        assert in_train ^ in_test


def test_assert_no_group_overlap_detects_related_rows(
    transport_frame_factory,
) -> None:
    frame = transport_frame_factory("bus", rows=4)
    train = frame.iloc[[0]]
    test = frame.iloc[[0]].copy()
    test["observation_id"] = "DIFFERENT-ID"

    with pytest.raises(ObservationLeakageError, match="related observations"):
        assert_no_group_overlap(train, test, TRANSPORT_GROUP_COLUMNS)


def test_assert_no_group_overlap_detects_duplicate_observation_ids(
    transport_frame_factory,
) -> None:
    frame = transport_frame_factory("bus", rows=4)
    train = frame.iloc[[0]]
    test = frame.iloc[[1]].copy()
    test["observation_id"] = train.iloc[0]["observation_id"]
    test["origin_city"] = "Separate City"
    test["origin_state"] = "Separate State"
    test["destination"] = "Separate Destination"
    test["travel_date"] = "2027-12-31"

    with pytest.raises(ObservationLeakageError, match="observation IDs"):
        assert_no_group_overlap(train, test, TRANSPORT_GROUP_COLUMNS)


def test_build_group_key_rejects_missing_columns(transport_frame_factory) -> None:
    frame = transport_frame_factory("bus", rows=4)
    with pytest.raises(ValueError, match="missing grouping columns"):
        build_group_key(frame, ("destination", "not_a_column"))


def test_build_group_key_rejects_missing_values(transport_frame_factory) -> None:
    frame = transport_frame_factory("bus", rows=4)
    frame.loc[0, "destination"] = None
    with pytest.raises(ValueError, match="must not contain missing values"):
        build_group_key(frame, TRANSPORT_GROUP_COLUMNS)


def test_split_requires_at_least_two_distinct_groups(
    transport_frame_factory,
) -> None:
    frame = transport_frame_factory("bus", rows=4)
    frame["origin_city"] = "Delhi"
    frame["origin_state"] = "Delhi"
    frame["destination"] = "Manali"
    frame["travel_date"] = "2026-05-15"

    with pytest.raises(ValueError, match="at least two distinct groups"):
        group_train_test_split(
            frame,
            group_columns=TRANSPORT_GROUP_COLUMNS,
        )


@pytest.mark.parametrize("test_size", [0, 1, -0.1, 1.5])
def test_split_rejects_invalid_test_size(
    test_size: float, transport_frame_factory
) -> None:
    frame = transport_frame_factory("bus", rows=4)
    with pytest.raises(ValueError, match="test_size"):
        group_train_test_split(
            frame,
            group_columns=TRANSPORT_GROUP_COLUMNS,
            test_size=test_size,
        )


def test_split_requires_at_least_two_rows(transport_frame_factory) -> None:
    frame = transport_frame_factory("bus", rows=1)
    with pytest.raises(ValueError, match="at least two rows"):
        group_train_test_split(
            frame,
            group_columns=TRANSPORT_GROUP_COLUMNS,
        )


def test_split_is_deterministic_with_random_state(
    transport_frame_factory,
) -> None:
    frame = transport_frame_factory("bus", rows=24)
    first_train, first_test = split_transport_train_test(frame, random_state=7)
    second_train, second_test = split_transport_train_test(frame, random_state=7)

    assert list(first_train["observation_id"]) == list(
        second_train["observation_id"]
    )
    assert list(first_test["observation_id"]) == list(second_test["observation_id"])
