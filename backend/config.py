"""Environment-based configuration for the CredPath Flask backend."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(BACKEND_DIR / ".env")


def _parse_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_origins(raw: str | None) -> list[str]:
    if not raw:
        return ["http://localhost:5173", "http://127.0.0.1:5173"]
    return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]


class Config:
    """Default configuration driven by environment variables."""

    DEBUG: bool = _parse_bool(os.getenv("FLASK_DEBUG"), default=False)
    TESTING: bool = False
    PORT: int = int(os.getenv("PORT", "5000"))

    _default_db_path = "/tmp/credpath.db" if os.getenv("VERCEL") else "credpath.db"
    _raw_db_path = os.getenv("DB_PATH", _default_db_path)
    DB_PATH: str = (
        _raw_db_path
        if _raw_db_path == ":memory:" or os.path.isabs(_raw_db_path)
        else str((BACKEND_DIR / _raw_db_path).resolve())
    )

    CORS_ORIGINS: list[str] = _parse_origins(os.getenv("CORS_ORIGINS"))
    MAX_CONTENT_LENGTH: int = 1 * 1024 * 1024  # 1 MB safeguard against oversized payloads

