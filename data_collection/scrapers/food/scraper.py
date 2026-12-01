"""Food and restaurant scraper (Stage 4 placeholder)."""

from __future__ import annotations

from typing import Any, Iterable, Mapping


class FoodScraper:
    """Collect restaurant listings and published menu prices.

    Only publicly published prices may be collected, and only where the source's
    terms and robots directives permit automated access.
    """

    def __init__(self, source_key: str) -> None:
        self.source_key = source_key

    def collect(
        self, destination: str, **kwargs: Any
    ) -> Iterable[Mapping[str, Any]]:
        raise NotImplementedError(
            "food scraping is not implemented in Stage 1; "
            "see data_collection/README.md"
        )
