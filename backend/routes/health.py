"""Health check endpoint."""

from __future__ import annotations

import sqlite3

from flask import Blueprint

from db import get_db, utc_now_iso
from responses import error_response, success_response

health_bp = Blueprint("health", __name__)


@health_bp.get("/api/health")
def health_check():
    """Verify API availability and SQLite database connectivity."""
    try:
        conn = get_db()
        conn.execute("SELECT 1").fetchone()
    except sqlite3.Error:
        return error_response(
            "DATABASE_UNAVAILABLE",
            "Unable to connect to the local database.",
            status_code=500,
        )

    return success_response(
        {
            "status": "ok",
            "database": "connected",
            "version": "1.0.0",
            "timestamp": utc_now_iso(),
        },
        status_code=200,
    )

