"""Accommodation data-source client (Stage 3 placeholder)."""

from __future__ import annotations

from typing import Any, Iterable, Mapping

from .base_client import BaseApiClient


class AccommodationClient(BaseApiClient):
    """Fetch accommodation listings from an approved structured source.

    Implementations must verify destination coverage before returning records
    and must never bypass authentication, paywalls, or access restrictions.
    """

    def fetch(
        self, destination: str, **kwargs: Any
    ) -> Iterable[Mapping[str, Any]]:
        raise NotImplementedError(
            "accommodation collection is not implemented in Stage 1; "
            "see data_collection/README.md"
        )
