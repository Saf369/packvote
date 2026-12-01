"""Accommodation scraper (Stage 4 placeholder)."""

from __future__ import annotations

from typing import Any, Iterable, Mapping


class AccommodationScraper:
    """Collect accommodation listings from approved official sources.

    The scraper must honour robots directives, terms of service, rate limits,
    and access restrictions, and must return raw payloads only.
    """

    def __init__(self, source_key: str) -> None:
        self.source_key = source_key

    def collect(
        self, destination: str, **kwargs: Any
    ) -> Iterable[Mapping[str, Any]]:
        raise NotImplementedError(
            "accommodation scraping is not implemented in Stage 1; "
            "see data_collection/README.md"
        )
