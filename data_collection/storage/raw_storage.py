"""Immutable storage for raw, untransformed source payloads.

Every payload is written once to a timestamped file and never overwritten. Raw
storage keeps the original source shape so extraction and validation remain
reproducible.
"""

from __future__ import annotations

import json
import os
import re
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Mapping

from ..config.destinations import normalize_destination
from ..config.settings import RAW_DATA_DIR


def _safe_slug(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return slug or "payload"


def save_raw_payload(
    payload: Any,
    *,
    layer: str,
    source_name: str,
    destination: str | None = None,
    root: str | Path | None = None,
) -> Path:
    """Persist a raw payload and return the written path.

    ``payload`` must be JSON-serialisable. ``destination``, when provided, must
    be one of the nine approved destinations.
    """
    if not isinstance(payload, (Mapping, list)):
        raise TypeError("raw payload must be a mapping or a list")
    canonical_destination: str | None = None
    destination_slug = "unscoped"
    if destination is not None:
        canonical_destination = normalize_destination(destination)
        if canonical_destination is None:
            raise ValueError(f"destination not in approved list: {destination!r}")
        destination_slug = _safe_slug(canonical_destination)

    root_path = Path(root) if root is not None else RAW_DATA_DIR
    target_dir = root_path / _safe_slug(layer) / _safe_slug(source_name)
    target_dir.mkdir(parents=True, exist_ok=True)

    captured_at = datetime.now(timezone.utc)
    filename = (
        f"{captured_at.strftime('%Y%m%dT%H%M%SZ')}_{destination_slug}_"
        f"{uuid.uuid4().hex[:8]}.json"
    )
    target = target_dir / filename
    document = {
        "layer": layer,
        "source_name": source_name,
        "destination": canonical_destination,
        "captured_at": captured_at.isoformat(),
        "payload": payload,
    }

    file_descriptor, temporary_name = tempfile.mkstemp(
        dir=target_dir, prefix=".tmp-", suffix=".json"
    )
    try:
        with os.fdopen(file_descriptor, "w", encoding="utf-8") as handle:
            json.dump(document, handle, ensure_ascii=False, indent=2, sort_keys=True)
        os.replace(temporary_name, target)
    except BaseException:
        Path(temporary_name).unlink(missing_ok=True)
        raise
    return target


def list_raw_payloads(
    layer: str | None = None, root: str | Path | None = None
) -> list[Path]:
    """List stored raw payloads, optionally filtered to one layer."""
    root_path = Path(root) if root is not None else RAW_DATA_DIR
    if not root_path.exists():
        return []
    pattern = f"{_safe_slug(layer)}/**/*.json" if layer else "**/*.json"
    return sorted(root_path.glob(pattern))
