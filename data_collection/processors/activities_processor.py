"""Activities cleaning, normalization, and deduplication (Stage 5 placeholder)."""

from __future__ import annotations

from typing import Any, Iterable, Mapping


class ActivitiesProcessor:
    """Normalize validated activities records without inventing values.

    Ambiguous values must be rejected or flagged for review, never guessed.
    """

    def process(
        self, records: Iterable[Mapping[str, Any]]
    ) -> list[dict[str, Any]]:
        raise NotImplementedError("activities processing is not implemented in Stage 1")
