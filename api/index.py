"""Vercel Python Serverless Function entrypoint for the CredPath Flask API.

Note: Vercel's filesystem is read-only outside /tmp, and /tmp is ephemeral
per function instance. When DB_PATH is unset on Vercel, backend/config.py
automatically falls back to /tmp/credpath.db so the prototype runs without
read-only database errors. For persistent storage, host the backend with a
persistent disk or migrate SQLite to a managed database (e.g. Postgres/Turso).
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("VERCEL", "1")
os.environ.setdefault("FLASK_DEBUG", "false")

from app import create_app  # noqa: E402

app = create_app()
