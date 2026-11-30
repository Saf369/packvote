"""Group-aware train/test splitting to prevent observation leakage."""

from __future__ import annotations

from collections.abc import Sequence

import pandas as pd
from sklearn.model_selection import GroupShuffleSplit

TRANSPORT_GROUP_COLUMNS = (
    "origin_city",
    "origin_state",
    "destination",
    "transport_mode",
    "travel_date",
)

ACCOMMODATION_GROUP_COLUMNS = (
    "destination",
    "accommodation_type",
    "travel_date",
)


class ObservationLeakageError(ValueError):
    """Raised when related observations appear in both train and test sets."""


def build_group_key(
    frame: pd.DataFrame,
    group_columns: Sequence[str],
) -> pd.Series:
    """Build a stable group key from the configured grouping columns."""
    columns = tuple(group_columns)
    missing = [column for column in columns if column not in frame.columns]
    if missing:
        raise ValueError(
            f"missing grouping columns: {', '.join(missing)}"
        )
    if frame.empty:
        raise ValueError("cannot build group keys for an empty frame")

    values = frame.loc[:, columns]
    missing_values = values.isna() | values.astype(str).apply(
        lambda column: column.str.strip().eq("")
    )
    if missing_values.any().any():
        raise ValueError("grouping columns must not contain missing values")

    return values.astype(str).agg("|".join, axis=1)


def assert_no_group_overlap(
    train: pd.DataFrame,
    test: pd.DataFrame,
    group_columns: Sequence[str],
) -> None:
    """Raise if a group or observation ID appears in both splits."""
    train_groups = set(build_group_key(train, group_columns))
    test_groups = set(build_group_key(test, group_columns))
    overlap = sorted(train_groups & test_groups)
    if overlap:
        preview = ", ".join(overlap[:5])
        raise ObservationLeakageError(
            f"related observations appear in both splits: {preview}"
        )

    if "observation_id" in train.columns and "observation_id" in test.columns:
        shared_ids = set(train["observation_id"].astype(str)) & set(
            test["observation_id"].astype(str)
        )
        if shared_ids:
            preview = ", ".join(sorted(shared_ids)[:5])
            raise ObservationLeakageError(
                f"observation IDs appear in both splits: {preview}"
            )


def group_train_test_split(
    frame: pd.DataFrame,
    *,
    group_columns: Sequence[str],
    test_size: float = 0.2,
    random_state: int = 42,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Split a frame by group, keeping related observations in one split.

    The default grouping columns keep a route/date or stay/date combination together.
    Callers can pass stricter or looser group columns for their data.
    """
    if not 0 < test_size < 1:
        raise ValueError("test_size must be between 0 and 1 (exclusive)")
    if len(frame) < 2:
        raise ValueError("at least two rows are required for a train/test split")

    groups = build_group_key(frame, group_columns)
    if groups.nunique() < 2:
        raise ValueError("at least two distinct groups are required for a split")

    splitter = GroupShuffleSplit(
        n_splits=1,
        test_size=test_size,
        random_state=random_state,
    )
    train_indices, test_indices = next(splitter.split(frame, groups=groups))
    if len(train_indices) == 0 or len(test_indices) == 0:
        raise ValueError("split produced an empty train or test set")

    train = frame.iloc[train_indices].reset_index(drop=True)
    test = frame.iloc[test_indices].reset_index(drop=True)
    assert_no_group_overlap(train, test, group_columns)
    return train, test


def split_transport_train_test(
    frame: pd.DataFrame,
    *,
    test_size: float = 0.2,
    random_state: int = 42,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Split transport observations using the default transport groups."""
    return group_train_test_split(
        frame,
        group_columns=TRANSPORT_GROUP_COLUMNS,
        test_size=test_size,
        random_state=random_state,
    )


def split_accommodation_train_test(
    frame: pd.DataFrame,
    *,
    test_size: float = 0.2,
    random_state: int = 42,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Split accommodation observations using the default accommodation groups."""
    return group_train_test_split(
        frame,
        group_columns=ACCOMMODATION_GROUP_COLUMNS,
        test_size=test_size,
        random_state=random_state,
    )
