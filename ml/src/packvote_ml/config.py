"""Application configuration for the PackVote ML project.

Configuration is read from environment variables (optionally via a local
``.env`` file). Paths are resolved relative to the ``ml/`` project root.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[2]
"""Absolute path to the ``ml/`` directory."""

load_dotenv(PROJECT_ROOT / ".env")

SUPPORTED_ENVIRONMENTS = frozenset({"development", "test", "production"})
SUPPORTED_LOG_LEVELS = frozenset({"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"})


def _resolve_path(raw: str) -> Path:
    """Resolve a configured path against the project root when relative."""
    path = Path(raw).expanduser()
    if not path.is_absolute():
        path = PROJECT_ROOT / path
    return path.resolve()


def _read_int(name: str, default: int, *, minimum: int, maximum: int) -> int:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ValueError(f"{name} must be an integer, got {raw!r}") from exc
    if not minimum <= value <= maximum:
        raise ValueError(f"{name} must be between {minimum} and {maximum}, got {value}")
    return value


@dataclass(frozen=True)
class Settings:
    """Immutable runtime settings."""

    environment: str
    log_level: str
    random_seed: int
    datasets_dir: Path
    artifacts_dir: Path
    reports_dir: Path
    transport_artifacts_dir: Path
    accommodation_artifacts_dir: Path
    api_host: str
    api_port: int

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    def ensure_directories(self) -> None:
        """Create the project data directories if they do not exist."""
        for path in (
            self.datasets_dir,
            self.datasets_dir / "raw",
            self.datasets_dir / "processed",
            self.datasets_dir / "samples",
            self.artifacts_dir,
            self.transport_artifacts_dir,
            self.accommodation_artifacts_dir,
            self.reports_dir,
        ):
            path.mkdir(parents=True, exist_ok=True)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Load settings from the environment once per process."""
    environment = os.getenv("PACKVOTE_ML_ENV", "development").strip().lower()
    if environment not in SUPPORTED_ENVIRONMENTS:
        supported = ", ".join(sorted(SUPPORTED_ENVIRONMENTS))
        raise ValueError(f"PACKVOTE_ML_ENV must be one of: {supported}")

    log_level = os.getenv("PACKVOTE_ML_LOG_LEVEL", "INFO").strip().upper()
    if log_level not in SUPPORTED_LOG_LEVELS:
        supported = ", ".join(sorted(SUPPORTED_LOG_LEVELS))
        raise ValueError(f"PACKVOTE_ML_LOG_LEVEL must be one of: {supported}")

    artifacts_dir = _resolve_path(os.getenv("PACKVOTE_ML_ARTIFACTS_DIR", "artifacts"))

    return Settings(
        environment=environment,
        log_level=log_level,
        random_seed=_read_int(
            "PACKVOTE_ML_RANDOM_SEED", 42, minimum=0, maximum=2**32 - 1
        ),
        datasets_dir=_resolve_path(os.getenv("PACKVOTE_ML_DATASETS_DIR", "datasets")),
        artifacts_dir=artifacts_dir,
        reports_dir=_resolve_path(os.getenv("PACKVOTE_ML_REPORTS_DIR", "reports")),
        transport_artifacts_dir=artifacts_dir / "transport",
        accommodation_artifacts_dir=artifacts_dir / "accommodation",
        api_host=os.getenv("PACKVOTE_ML_API_HOST", "127.0.0.1"),
        api_port=_read_int(
            "PACKVOTE_ML_API_PORT", 8000, minimum=1, maximum=65535
        ),
    )
