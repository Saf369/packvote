"""Activity and operator scraper (Stage 4 placeholder)."""

from __future__ import annotations

from typing import Any, Iterable, Mapping


class ActivitiesScraper:
    """Collect activity listings from official operator and venue sources.

    Never bypass booking authentication or payment walls, and only collect
    publicly published prices and inclusions.
    """

    def __init__(self, source_key: str) -> None:
        self.source_key = source_key

    def collect(
        self, destination: str, **kwargs: Any
    ) -> Iterable[Mapping[str, Any]]:
        raise NotImplementedError(
            "activities scraping is not implemented in Stage 1; "
            "see data_collection/README.md"
        )
