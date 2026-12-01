"""Restaurant and menu data-source client (Stage 3 placeholder)."""

from __future__ import annotations

from typing import Any, Iterable, Mapping

from .base_client import BaseApiClient


class RestaurantClient(BaseApiClient):
    """Fetch restaurant and published-menu data from an approved source.

    Implementations must verify destination coverage before returning records
    and must respect the source's licence and access rules.
    """

    def fetch(
        self, destination: str, **kwargs: Any
    ) -> Iterable[Mapping[str, Any]]:
        raise NotImplementedError(
            "restaurant collection is not implemented in Stage 1; "
            "see data_collection/README.md"
        )
