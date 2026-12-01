"""Single source of truth for the destinations PackVote supports.

Only the nine destinations defined here may be collected. There is no fallback
list and no "all of India" mode: anything else must be rejected downstream.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class Destination:
    """An approved PackVote destination."""

    name: str
    state: str
    slug: str

    @property
    def label(self) -> str:
        """Human-readable ``name — state`` label."""
        return f"{self.name} — {self.state}"


DESTINATIONS: tuple[Destination, ...] = (
    Destination("Srinagar", "Jammu & Kashmir", "srinagar"),
    Destination("Manali", "Himachal Pradesh", "manali"),
    Destination("Jaipur", "Rajasthan", "jaipur"),
    Destination("Rishikesh", "Uttarakhand", "rishikesh"),
    Destination("Shillong", "Meghalaya", "shillong"),
    Destination("Goa", "Goa", "goa"),
    Destination("Munnar", "Kerala", "munnar"),
    Destination("Ooty", "Tamil Nadu", "ooty"),
    Destination("Lonavala", "Maharashtra", "lonavala"),
)

DESTINATION_NAMES: tuple[str, ...] = tuple(item.name for item in DESTINATIONS)
DESTINATION_SLUGS: tuple[str, ...] = tuple(item.slug for item in DESTINATIONS)

_BY_NAME = {item.name.casefold(): item for item in DESTINATIONS}
_BY_SLUG = {item.slug: item for item in DESTINATIONS}


def normalize_destination(value: object) -> Optional[str]:
    """Return the canonical destination name, or ``None`` if unsupported.

    Matching is case-insensitive, trims surrounding whitespace, and also accepts
    the lowercase slug. Anything not in the approved list returns ``None``.
    """
    if not isinstance(value, str):
        return None
    key = value.strip().casefold()
    if not key:
        return None
    destination = _BY_NAME.get(key) or _BY_SLUG.get(key)
    return destination.name if destination is not None else None


def get_destination(value: object) -> Optional[Destination]:
    """Return the :class:`Destination` for a supported value, else ``None``."""
    canonical = normalize_destination(value)
    if canonical is None:
        return None
    return _BY_NAME[canonical.casefold()]


def is_supported_destination(value: object) -> bool:
    """Return ``True`` only for the nine approved destinations."""
    return normalize_destination(value) is not None
