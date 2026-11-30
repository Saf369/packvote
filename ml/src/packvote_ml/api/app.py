"""Minimal FastAPI application shell.

Stage 2 exposes only a health endpoint. No model is loaded or called.
"""

from __future__ import annotations

from fastapi import FastAPI

from packvote_ml import __version__
from packvote_ml.config import get_settings


def create_app() -> FastAPI:
    """Build the FastAPI application."""
    settings = get_settings()

    application = FastAPI(
        title="PackVote ML Cost Prediction API",
        version=__version__,
        description=(
            "Transport and accommodation cost estimation service. "
            "Stage 2 shell: no models are loaded."
        ),
    )

    @application.get("/health", tags=["system"])
    def health() -> dict[str, object]:
        return {
            "status": "ok",
            "service": "packvote-ml",
            "version": __version__,
            "environment": settings.environment,
            "model_loaded": False,
        }

    return application


app = create_app()
