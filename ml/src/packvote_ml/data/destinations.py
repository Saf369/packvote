"""Canonical metadata for the nine supported PackVote destinations.

Metadata is planning reference only. No transport or accommodation prices are stored
here, and none of these values are price observations.
"""

from __future__ import annotations

from dataclasses import dataclass

import pandas as pd

from .schemas import DESTINATION_COLUMNS


@dataclass(frozen=True)
class Destination:
    destination_id: str
    destination_name: str
    state: str
    latitude: float
    longitude: float
    destination_category: str
    common_travel_seasons: tuple[str, ...]


DESTINATIONS: tuple[Destination, ...] = (
    Destination(
        "srinagar",
        "Srinagar",
        "Jammu & Kashmir",
        34.0837,
        74.7973,
        "hill_station",
        ("spring", "summer", "autumn"),
    ),
    Destination(
        "manali",
        "Manali",
        "Himachal Pradesh",
        32.2432,
        77.1892,
        "hill_station",
        ("spring", "summer", "autumn"),
    ),
    Destination(
        "jaipur",
        "Jaipur",
        "Rajasthan",
        26.9124,
        75.7873,
        "heritage_city",
        ("winter", "spring", "autumn"),
    ),
    Destination(
        "rishikesh",
        "Rishikesh",
        "Uttarakhand",
        30.0869,
        78.2676,
        "spiritual",
        ("spring", "autumn", "winter"),
    ),
    Destination(
        "shillong",
        "Shillong",
        "Meghalaya",
        25.5788,
        91.8933,
        "hill_station",
        ("spring", "summer", "autumn"),
    ),
    Destination(
        "goa",
        "Goa",
        "Goa",
        15.2993,
        74.1240,
        "beach",
        ("winter", "spring", "autumn"),
    ),
    Destination(
        "munnar",
        "Munnar",
        "Kerala",
        10.0889,
        77.0595,
        "hill_station",
        ("winter", "spring", "autumn"),
    ),
    Destination(
        "ooty",
        "Ooty",
        "Tamil Nadu",
        11.4102,
        76.6950,
        "hill_station",
        ("winter", "spring", "summer"),
    ),
    Destination(
        "lonavala",
        "Lonavala",
        "Maharashtra",
        18.7546,
        73.4062,
        "hill_station",
        ("monsoon", "winter"),
    ),
)

DESTINATION_NAMES = frozenset(destination.destination_name for destination in DESTINATIONS)
DESTINATION_STATES = {
    destination.destination_name: destination.state for destination in DESTINATIONS
}
DESTINATION_BY_ID = {
    destination.destination_id: destination for destination in DESTINATIONS
}
DESTINATION_BY_NAME = {
    destination.destination_name: destination for destination in DESTINATIONS
}


def destination_records() -> list[dict[str, object]]:
    """Return destination metadata as plain records in canonical column order."""
    return [
        {
            "destination_id": destination.destination_id,
            "destination_name": destination.destination_name,
            "state": destination.state,
            "latitude": destination.latitude,
            "longitude": destination.longitude,
            "destination_category": destination.destination_category,
            "common_travel_seasons": ",".join(destination.common_travel_seasons),
        }
        for destination in DESTINATIONS
    ]


def destinations_frame() -> pd.DataFrame:
    """Return canonical destination metadata as a DataFrame."""
    return pd.DataFrame(destination_records(), columns=DESTINATION_COLUMNS)
