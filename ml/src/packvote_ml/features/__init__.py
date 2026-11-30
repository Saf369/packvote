"""Feature engineering, schema validation, and preprocessing pipelines."""

from .pipelines import build_accommodation_pipeline, build_transport_pipeline
from .schema import (
    FeatureSchemaError,
    validate_accommodation_features,
    validate_transport_features,
)
from .splitting import (
    ACCOMMODATION_GROUP_COLUMNS,
    TRANSPORT_GROUP_COLUMNS,
    ObservationLeakageError,
    assert_no_group_overlap,
    build_group_key,
    group_train_test_split,
    split_accommodation_train_test,
    split_transport_train_test,
)
from .specs import (
    ACCOMMODATION_SPEC,
    BUS_SPEC,
    CAB_SPEC,
    TRAIN_SPEC,
    TRANSPORT_SPECS,
    AccommodationFeatureSpec,
    TransportFeatureSpec,
    get_transport_spec,
)

__all__ = [
    "ACCOMMODATION_GROUP_COLUMNS",
    "ACCOMMODATION_SPEC",
    "BUS_SPEC",
    "CAB_SPEC",
    "TRAIN_SPEC",
    "TRANSPORT_GROUP_COLUMNS",
    "TRANSPORT_SPECS",
    "AccommodationFeatureSpec",
    "FeatureSchemaError",
    "ObservationLeakageError",
    "TransportFeatureSpec",
    "assert_no_group_overlap",
    "build_accommodation_pipeline",
    "build_group_key",
    "build_transport_pipeline",
    "get_transport_spec",
    "group_train_test_split",
    "split_accommodation_train_test",
    "split_transport_train_test",
    "validate_accommodation_features",
    "validate_transport_features",
]
