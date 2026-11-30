"""Stage 2 smoke tests: package imports, configuration and API shell."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

import packvote_ml
from packvote_ml.api.app import create_app
from packvote_ml.config import PROJECT_ROOT, get_settings

REQUIRED_DIRECTORIES = [
    "datasets/raw",
    "datasets/processed",
    "datasets/samples",
    "scripts",
    "src/packvote_ml/data",
    "src/packvote_ml/features",
    "src/packvote_ml/models",
    "src/packvote_ml/training",
    "src/packvote_ml/evaluation",
    "src/packvote_ml/prediction",
    "src/packvote_ml/api",
    "artifacts/transport",
    "artifacts/accommodation",
    "reports",
    "tests",
]


def test_package_imports() -> None:
    assert packvote_ml.__version__ == "0.1.0"


def test_project_structure_exists() -> None:
    missing = [
        relative
        for relative in REQUIRED_DIRECTORIES
        if not (PROJECT_ROOT / relative).is_dir()
    ]
    assert missing == []


def test_settings_resolve_inside_project() -> None:
    settings = get_settings()
    assert settings.environment in {"development", "test", "production"}
    assert settings.datasets_dir == PROJECT_ROOT / "datasets"
    assert settings.artifacts_dir == PROJECT_ROOT / "artifacts"
    assert settings.transport_artifacts_dir == PROJECT_ROOT / "artifacts" / "transport"
    assert (
        settings.accommodation_artifacts_dir
        == PROJECT_ROOT / "artifacts" / "accommodation"
    )
    assert isinstance(settings.random_seed, int)


def test_health_endpoint() -> None:
    client = TestClient(create_app())
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "packvote-ml"
    assert body["model_loaded"] is False


def test_no_artifacts_committed() -> None:
    artifacts = PROJECT_ROOT / "artifacts"
    tracked = [
        path
        for path in artifacts.rglob("*")
        if path.is_file() and path.name != ".gitkeep"
    ]
    assert tracked == []
