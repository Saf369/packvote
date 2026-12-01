"""Shared field rules that every collection layer must satisfy."""

from __future__ import annotations

from dataclasses import dataclass

COMMON_REQUIRED_FIELDS: tuple[str, ...] = (
    "destination",
    "price_inr",
    "price_basis",
    "source_name",
    "source_url",
    "observation_timestamp",
)

LAYERS: tuple[str, ...] = ("accommodation", "food", "activities")

PRICE_BASIS_LABELS: dict[str, str] = {
    "per_room_per_night": "per room per night",
    "total_booking": "total booking",
    "per_item": "per item",
    "per_serving": "per serving",
    "per_meal": "per meal",
    "per_person": "per person",
    "per_group": "per group",
}


@dataclass(frozen=True)
class LayerSchema:
    """A validated, immutable description of one layer's CSV contract."""

    layer: str
    fields: tuple[str, ...]
    required_fields: tuple[str, ...]
    price_bases: tuple[str, ...]

    def __post_init__(self) -> None:
        if self.layer not in LAYERS:
            raise ValueError(f"unknown layer: {self.layer!r}")
        if not self.fields:
            raise ValueError("a schema needs at least one field")
        if len(set(self.fields)) != len(self.fields):
            raise ValueError(f"duplicate field names in {self.layer} schema")
        missing_required = [name for name in self.required_fields if name not in self.fields]
        if missing_required:
            raise ValueError(
                f"{self.layer} required fields missing from fields: {missing_required}"
            )
        missing_common = [name for name in COMMON_REQUIRED_FIELDS if name not in self.fields]
        if missing_common:
            raise ValueError(f"{self.layer} schema missing common fields: {missing_common}")
        if not self.price_bases:
            raise ValueError(f"{self.layer} schema needs at least one price basis")
        unknown_bases = [basis for basis in self.price_bases if basis not in PRICE_BASIS_LABELS]
        if unknown_bases:
            raise ValueError(f"{self.layer} schema has unknown price bases: {unknown_bases}")

    def empty_row(self) -> dict[str, str]:
        """Return a row dict with every field present and empty."""
        return {name: "" for name in self.fields}
