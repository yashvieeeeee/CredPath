"""Shared pytest fixtures for CredPath backend tests."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import create_app


@pytest.fixture()
def db_path(tmp_path: Path) -> str:
    return str(tmp_path / "test_credpath.db")


@pytest.fixture()
def app(db_path: str):
    application = create_app(
        {
            "TESTING": True,
            "DEBUG": False,
            "DB_PATH": db_path,
            "CORS_ORIGINS": ["http://localhost:5173"],
        }
    )
    return application


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def valid_profile_payload() -> dict:
    return {
        "display_name": "Aarav",
        "profile_label": "Primary Credit Profile",
        "self_reported_score": 688,
        "total_credit_limit": 60000,
        "outstanding_balance": 46000,
        "accounts_count": 1,
        "missed_payments_12m": 0,
        "has_overdue_payment": False,
        "recent_enquiries_6m": 2,
        "oldest_account_months": 14,
        "has_unfamiliar_account": False,
        "uses_autopay": False,
        "accounts": [
            {"label": "Primary Card", "limit": 60000, "balance": 46000},
        ],
    }

