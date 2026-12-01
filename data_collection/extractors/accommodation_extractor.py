"""Map raw accommodation payloads to the canonical schema."""

from __future__ import annotations

from typing import Any, Mapping


class AccommodationExtractor:
    """Translate inspected source fields into canonical accommodation fields.

    Column mappings are added only after a source dataset has been inspected.
    This stage deliberately assumes no source columns.
    """

    def extract(self, raw_record: Mapping[str, Any]) -> dict[str, Any]:
        raise NotImplementedError(
            "accommodation extraction is not implemented in Stage 1; "
            "source columns must be inspected first"
        )
