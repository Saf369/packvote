"""Base contract for structured data-source clients.

Stage 1 defines interfaces only: no network calls are performed and no
credentials are read unless a subclass explicitly asks for them. Every client
must honour licensing, terms of service, rate limits, and API quotas.
"""

from __future__ import annotations

import os
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, Iterable, Mapping

from ..config.settings import RATE_LIMIT_SECONDS, REQUEST_TIMEOUT_SECONDS, USER_AGENT


class MissingCredentialError(RuntimeError):
    """Raised when a required environment variable is not set."""


@dataclass(frozen=True)
class ClientConfig:
    """Transport-level settings shared by source clients."""

    source_key: str
    timeout_seconds: float = REQUEST_TIMEOUT_SECONDS
    rate_limit_seconds: float = RATE_LIMIT_SECONDS
    user_agent: str = USER_AGENT


class BaseApiClient(ABC):
    """Read-only client for an approved structured source.

    Subclasses return raw records only. Mapping to a canonical schema belongs to
    ``extractors/`` and validation belongs to ``validators/``.
    """

    def __init__(self, config: ClientConfig) -> None:
        self.config = config

    @staticmethod
    def read_credential(env_var: str) -> str:
        """Read a credential from the environment or fail loudly."""
        value = os.environ.get(env_var)
        if not value:
            raise MissingCredentialError(f"environment variable {env_var} is not set")
        return value

    @abstractmethod
    def fetch(
        self, destination: str, **kwargs: Any
    ) -> Iterable[Mapping[str, Any]]:
        """Yield raw records for one approved destination."""
        raise NotImplementedError
