"""Reusable preprocessing pipelines for PackVote cost prediction.

The pipelines perform feature selection and preprocessing only. No final estimator is
trained here. Each transport mode has a separate pipeline so per-person and per-vehicle
targets cannot be mixed.
"""

from __future__ import annotations

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, StandardScaler

from .schema import FeatureSchemaValidator
from .specs import (
    ACCOMMODATION_SPEC,
    AccommodationFeatureSpec,
    TransportFeatureSpec,
    get_transport_spec,
)


def _coerce_numeric(values):
    """Convert selected feature columns to numeric, leaving missing values as NaN."""
    if isinstance(values, pd.DataFrame):
        return values.apply(pd.to_numeric, errors="coerce")
    return pd.to_numeric(values, errors="coerce")


def _numeric_pipeline() -> Pipeline:
    return Pipeline(
        steps=[
            (
                "coerce_numeric",
                FunctionTransformer(_coerce_numeric, feature_names_out="one-to-one"),
            ),
            ("impute", SimpleImputer(strategy="median")),
            ("scale", StandardScaler()),
        ]
    )


def _categorical_pipeline() -> Pipeline:
    return Pipeline(
        steps=[
            ("impute", SimpleImputer(strategy="most_frequent")),
            (
                "encode",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
            ),
        ]
    )


def _build_pipeline(
    spec: TransportFeatureSpec | AccommodationFeatureSpec,
    validator: FeatureSchemaValidator,
) -> Pipeline:
    column_transformer = ColumnTransformer(
        transformers=[
            (
                "cat",
                _categorical_pipeline(),
                list(spec.categorical_features),
            ),
            (
                "num",
                _numeric_pipeline(),
                list(spec.numerical_features),
            ),
        ],
        remainder="drop",
        verbose_feature_names_out=True,
    )

    return Pipeline(
        steps=[
            ("schema", validator),
            ("columns", column_transformer),
        ]
    )


def build_transport_pipeline(mode: str) -> Pipeline:
    """Build the preprocessing pipeline for ``bus``, ``train``, or ``cab``."""
    spec = get_transport_spec(mode)
    validator = FeatureSchemaValidator(
        required_columns=spec.required_columns,
        numeric_columns=spec.numerical_features,
        single_value_columns={
            "transport_mode": spec.mode,
            "price_basis": spec.price_basis,
        },
        dataset_name=f"transport[{spec.mode}]",
    )
    return _build_pipeline(spec, validator)


def build_accommodation_pipeline() -> Pipeline:
    """Build the accommodation preprocessing pipeline."""
    validator = FeatureSchemaValidator(
        required_columns=ACCOMMODATION_SPEC.required_columns,
        numeric_columns=ACCOMMODATION_SPEC.numerical_features,
        dataset_name="accommodation",
    )
    return _build_pipeline(ACCOMMODATION_SPEC, validator)
