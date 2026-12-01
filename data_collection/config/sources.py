"""Approved source categories and their access rules.

This registry describes *categories* of sources. A concrete domain may only be
added after its licence, terms of service, robots directives, and destination
coverage have been verified. No credentials belong in this file.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum


class SourceType(str, Enum):
    """Supported source categories."""

    KAGGLE_DATASET = "kaggle_dataset"
    HUGGINGFACE_DATASET = "huggingface_dataset"
    PUBLIC_API = "public_api"
    OFFICIAL_ACCOMMODATION_SITE = "official_accommodation_site"
    RESTAURANT_SITE = "restaurant_site"
    ACTIVITY_OPERATOR_SITE = "activity_operator_site"


@dataclass(frozen=True)
class SourceDefinition:
    """A source category with licensing and credential requirements."""

    key: str
    name: str
    source_type: SourceType
    layers: tuple[str, ...]
    requires_credentials: bool = False
    credential_env_vars: tuple[str, ...] = ()
    license_note: str = ""
    notes: str = ""


SOURCES: dict[str, SourceDefinition] = {
    "kaggle": SourceDefinition(
        key="kaggle",
        name="Kaggle datasets",
        source_type=SourceType.KAGGLE_DATASET,
        layers=("accommodation", "food", "activities"),
        requires_credentials=True,
        credential_env_vars=("KAGGLE_USERNAME", "KAGGLE_KEY"),
        license_note="Use only datasets whose licence permits research and model training.",
        notes="Download only after verifying destination coverage and provenance.",
    ),
    "huggingface": SourceDefinition(
        key="huggingface",
        name="Hugging Face datasets",
        source_type=SourceType.HUGGINGFACE_DATASET,
        layers=("accommodation", "food", "activities"),
        requires_credentials=True,
        credential_env_vars=("HUGGINGFACE_API_TOKEN",),
        license_note="Respect each dataset card licence and usage restrictions.",
        notes="Public datasets may use an anonymous token; never hardcode it.",
    ),
    "public_api": SourceDefinition(
        key="public_api",
        name="Public APIs",
        source_type=SourceType.PUBLIC_API,
        layers=("accommodation", "food", "activities"),
        requires_credentials=True,
        credential_env_vars=("PACKVOTE_SOURCE_API_KEY",),
        license_note="Follow the API terms, quotas, and attribution requirements.",
        notes="Rate limits and caching must be honoured.",
    ),
    "official_accommodation_sites": SourceDefinition(
        key="official_accommodation_sites",
        name="Official hotel and accommodation websites",
        source_type=SourceType.OFFICIAL_ACCOMMODATION_SITE,
        layers=("accommodation",),
        license_note="Collect only publicly published prices and property details.",
        notes="Honour robots directives and terms; never bypass access controls.",
    ),
    "restaurant_sites": SourceDefinition(
        key="restaurant_sites",
        name="Restaurant websites and published menus",
        source_type=SourceType.RESTAURANT_SITE,
        layers=("food",),
        license_note="Use publicly published menu prices with source attribution.",
        notes="Do not scrape aggregators that forbid automated access.",
    ),
    "activity_operator_sites": SourceDefinition(
        key="activity_operator_sites",
        name="Official attraction and activity operator websites",
        source_type=SourceType.ACTIVITY_OPERATOR_SITE,
        layers=("activities",),
        license_note="Use publicly published activity prices and inclusions.",
        notes="Do not bypass booking authentication or payment walls.",
    ),
}


def get_source(key: str) -> SourceDefinition:
    """Return a source definition by key, raising ``KeyError`` if unknown."""
    try:
        return SOURCES[key]
    except KeyError as exc:
        raise KeyError(f"unknown source key: {key!r}") from exc


def sources_for_layer(layer: str) -> tuple[SourceDefinition, ...]:
    """Return every source category that may provide the given layer."""
    return tuple(source for source in SOURCES.values() if layer in source.layers)
