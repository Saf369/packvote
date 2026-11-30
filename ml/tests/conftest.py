"""Synthetic feature frames for preprocessing tests.

These builders create **synthetic** records only. They are not genuine observations and
must never be used to claim model accuracy.
"""

from __future__ import annotations

import pandas as pd
import pytest

DESTINATIONS = [
    "Srinagar",
    "Manali",
    "Jaipur",
    "Rishikesh",
    "Shillong",
    "Goa",
    "Munnar",
    "Ooty",
    "Lonavala",
]

ORIGINS = [
    ("Delhi", "Delhi"),
    ("Mumbai", "Maharashtra"),
    ("Bengaluru", "Karnataka"),
]

SEASON_BY_MONTH = {
    1: "winter",
    2: "winter",
    3: "spring",
    4: "spring",
    5: "summer",
    6: "summer",
    7: "monsoon",
    8: "monsoon",
    9: "autumn",
    10: "autumn",
    11: "post_monsoon",
    12: "winter",
}

TRAIN_CLASSES = ["3A", "2A", "sleeper"]
VEHICLE_CATEGORIES = ["ac_sleeper", "non_ac_seater"]
ACCOMMODATION_TYPES = ["hotel", "homestay", "resort"]
ACCOMMODATION_CATEGORIES = ["budget", "midrange", "premium"]
MEAL_PLANS = ["room_only", "breakfast", "half_board", "full_board"]


def make_transport_frame(mode: str, rows: int = 12) -> pd.DataFrame:
    """Build a synthetic transport feature frame for one mode."""
    key = mode.strip().lower()
    records = []
    for index in range(rows):
        month = index % 12 + 1
        origin_city, origin_state = ORIGINS[index % len(ORIGINS)]
        records.append(
            {
                "observation_id": f"SYNTH-{key.upper()}-{index + 1:04d}",
                "origin_city": origin_city,
                "origin_state": origin_state,
                "destination": DESTINATIONS[index % len(DESTINATIONS)],
                "transport_mode": key,
                "distance_km": float(120 + 37 * index),
                "travel_date": f"2026-{month:02d}-15",
                "travel_month": month,
                "season": SEASON_BY_MONTH[month],
                "is_weekend": "1" if index % 2 else "0",
                "group_size": 1 + index % 6,
                "vehicle_category": (
                    "" if key == "train" else VEHICLE_CATEGORIES[index % 2]
                ),
                "train_class": (
                    TRAIN_CLASSES[index % len(TRAIN_CLASSES)] if key == "train" else ""
                ),
                "advance_booking_days": index * 2,
                "price_inr": float(500 + 125 * index),
                "price_basis": "per_vehicle" if key == "cab" else "per_person",
                "provider": "TEST_FIXTURE",
                "source": "SYNTHETIC / PIPELINE TEST ONLY",
                "observed_at": "2026-01-01T09:00:00+05:30",
                "availability_status": "available",
            }
        )
    return pd.DataFrame.from_records(records)


def make_accommodation_frame(rows: int = 12) -> pd.DataFrame:
    """Build a synthetic accommodation feature frame."""
    records = []
    for index in range(rows):
        month = index % 12 + 1
        records.append(
            {
                "observation_id": f"SYNTH-ACCOM-{index + 1:04d}",
                "destination": DESTINATIONS[index % len(DESTINATIONS)],
                "accommodation_type": ACCOMMODATION_TYPES[
                    index % len(ACCOMMODATION_TYPES)
                ],
                "travel_date": f"2026-{month:02d}-15",
                "travel_month": month,
                "season": SEASON_BY_MONTH[month],
                "is_weekend": "1" if index % 2 else "0",
                "accommodation_category": ACCOMMODATION_CATEGORIES[
                    index % len(ACCOMMODATION_CATEGORIES)
                ],
                "guest_count": 1 + index % 4,
                "room_count": 1 + index % 3,
                "nights": 1 + index % 5,
                "meal_plan": MEAL_PLANS[index % len(MEAL_PLANS)],
                "advance_booking_days": index * 2,
                "price_per_room_per_night_inr": float(1800 + 250 * index),
                "taxes_inr": float(100 + 10 * index),
                "provider": "TEST_FIXTURE",
                "source": "SYNTHETIC / PIPELINE TEST ONLY",
                "observed_at": "2026-01-01T09:00:00+05:30",
                "availability_status": "available",
            }
        )
    return pd.DataFrame.from_records(records)


@pytest.fixture
def transport_frame_factory():
    """Return a callable that builds synthetic transport frames."""
    return make_transport_frame


@pytest.fixture
def accommodation_frame_factory():
    """Return a callable that builds synthetic accommodation frames."""
    return make_accommodation_frame
