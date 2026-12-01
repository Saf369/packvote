"""Non-secret runtime settings, paths, and collection targets.

Credential values are never stored here. Only environment-variable names belong
in configuration files.
"""

from __future__ import annotations

import os
from pathlib import Path

from .destinations import DESTINATIONS

BASE_DIR = Path(__file__).resolve().parent.parent
DATASETS_DIR = BASE_DIR / "datasets"
RAW_DATA_DIR = DATASETS_DIR / "raw"
PROCESSED_DATA_DIR = DATASETS_DIR / "processed"
REJECTED_DATA_DIR = DATASETS_DIR / "rejected"
LOGS_DIR = BASE_DIR / "logs"

CURRENCY = "INR"

LAYERS: tuple[str, ...] = ("accommodation", "food", "activities")

# Initial targets, not guaranteed data availability. Never pad these numbers
# with fabricated, synthetic, or unrelated records.
TARGET_RECORDS_PER_DESTINATION: dict[str, int] = {
    "accommodation": 200,
    "food": 200,
    "activities": 100,
}

TARGET_RECORDS_TOTAL: dict[str, int] = {
    layer: per_destination * len(DESTINATIONS)
    for layer, per_destination in TARGET_RECORDS_PER_DESTINATION.items()
}

OUTPUT_FILENAMES: dict[str, str] = {
    "accommodation": "accommodation.csv",
    "food": "food.csv",
    "activities": "activities.csv",
}
SUMMARY_FILENAME = "collection_summary.csv"
COVERAGE_FILENAME = "destination_coverage.csv"

REQUEST_TIMEOUT_SECONDS = float(os.environ.get("PACKVOTE_REQUEST_TIMEOUT_SECONDS", "30"))
RATE_LIMIT_SECONDS = float(os.environ.get("PACKVOTE_RATE_LIMIT_SECONDS", "2"))
USER_AGENT = os.environ.get(
    "PACKVOTE_COLLECTOR_USER_AGENT",
    "PackVoteDataCollector/0.1 (respectful research collection; repository owner contact)",
)
