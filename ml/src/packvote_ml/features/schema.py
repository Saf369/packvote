"""Feature schema validation and a scikit-learn transformer that enforces it."""

from __future__ import annotations

from typing import Mapping

import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin

from .specs import (
    ACCOMMODATION_SPEC,
    AccommodationFeatureSpec,
    TransportFeatureSpec,
    get_transport_spec,
)


class FeatureSchemaError(ValueError):
    """Raised when a feature frame does not match the required schema."""


def _validate_required_columns(
    frame: pd.DataFrame,
    columns: tuple[str, ...],
    dataset: str,
) -> None:
    missing = [column for column in columns if column not in frame.columns]
    if missing:
        raise FeatureSchemaError(
            f"{dataset}: missing required feature columns: {', '.join(missing)}"
        )


def _validate_numeric_columns(
    frame: pd.DataFrame,
    columns: tuple[str, ...],
    dataset: str,
) -> None:
    for column in columns:
        raw = frame[column]
        numeric = pd.to_numeric(raw, errors="coerce")
        text = raw.astype(str).str.strip().str.lower()
        non_blank = raw.notna() & text.ne("") & text.ne("nan")
        invalid = non_blank & numeric.isna()
        if invalid.any():
            rows = ", ".join(str(index + 2) for index in frame.index[invalid][:5])
            raise FeatureSchemaError(
                f"{dataset}: {column} must be numeric or missing; invalid values at "
                f"row(s) {rows}"
            )


def _validate_single_value(
    frame: pd.DataFrame,
    column: str,
    expected: str,
    dataset: str,
) -> None:
    raw = frame[column]
    values = raw.astype(str).str.strip().str.lower()
    missing = raw.isna() | values.eq("") | values.eq("nan") | values.eq("none")
    if missing.any():
        rows = ", ".join(str(index + 2) for index in frame.index[missing][:5])
        raise FeatureSchemaError(
            f"{dataset}: {column} must not contain missing values; "
            f"missing at row(s) {rows}"
        )

    unique = sorted(set(values))
    if unique != [expected.lower()]:
        raise FeatureSchemaError(
            f"{dataset}: {column} must contain only {expected!r}; found {unique}"
        )


def validate_transport_features(
    frame: pd.DataFrame,
    mode: str,
    *,
    require_target: bool = False,
) -> TransportFeatureSpec:
    """Validate a transport feature frame and return its specification."""
    spec = get_transport_spec(mode)
    dataset = f"transport[{spec.mode}]"

    if not isinstance(frame, pd.DataFrame):
        raise FeatureSchemaError(f"{dataset}: expected a pandas DataFrame")
    _validate_required_columns(frame, spec.required_columns, dataset)
    if frame.empty:
        raise FeatureSchemaError(f"{dataset}: at least one row is required")
    _validate_numeric_columns(frame, spec.numerical_features, dataset)
    _validate_single_value(frame, "transport_mode", spec.mode, dataset)
    _validate_single_value(frame, "price_basis", spec.price_basis, dataset)

    if require_target:
        _validate_required_columns(frame, (spec.target,), dataset)
        _validate_numeric_columns(frame, (spec.target,), dataset)

    return spec


def validate_accommodation_features(
    frame: pd.DataFrame,
    *,
    require_target: bool = False,
) -> AccommodationFeatureSpec:
    """Validate an accommodation feature frame and return its specification."""
    spec = ACCOMMODATION_SPEC
    dataset = "accommodation"

    if not isinstance(frame, pd.DataFrame):
        raise FeatureSchemaError(f"{dataset}: expected a pandas DataFrame")
    _validate_required_columns(frame, spec.required_columns, dataset)
    if frame.empty:
        raise FeatureSchemaError(f"{dataset}: at least one row is required")
    _validate_numeric_columns(frame, spec.numerical_features, dataset)

    if require_target:
        _validate_required_columns(frame, (spec.target,), dataset)
        _validate_numeric_columns(frame, (spec.target,), dataset)

    return spec


class FeatureSchemaValidator(BaseEstimator, TransformerMixin):
    """Validate required columns, numeric dtypes, and constant mode/basis columns.

    The transformer is a no-op on the data itself. It exists so that both ``fit`` and
    ``transform`` enforce the same schema, including at inference time.
    """

    def __init__(
        self,
        required_columns=(),
        numeric_columns=(),
        single_value_columns: Mapping[str, str] | None = None,
        dataset_name: str = "features",
    ):
        self.required_columns = required_columns
        self.numeric_columns = numeric_columns
        self.single_value_columns = single_value_columns
        self.dataset_name = dataset_name

    def fit(self, X, y=None):  # noqa: N803 - sklearn API
        self._validate(X)
        return self

    def transform(self, X):  # noqa: N803 - sklearn API
        self._validate(X)
        return X

    def _validate(self, frame) -> None:
        if not isinstance(frame, pd.DataFrame):
            raise FeatureSchemaError(
                f"{self.dataset_name}: expected a pandas DataFrame"
            )
        required = tuple(self.required_columns)
        numeric = tuple(self.numeric_columns)
        _validate_required_columns(frame, required, self.dataset_name)
        _validate_numeric_columns(frame, numeric, self.dataset_name)

        if frame.empty:
            raise FeatureSchemaError(
                f"{self.dataset_name}: at least one row is required"
            )

        for column, expected in (self.single_value_columns or {}).items():
            _validate_single_value(frame, column, expected, self.dataset_name)
