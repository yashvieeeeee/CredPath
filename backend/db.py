"""SQLite database connection management and idempotent schema initialisation."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from flask import Flask, current_app, g

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS user_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    display_name TEXT NOT NULL CHECK (length(trim(display_name)) > 0 AND length(display_name) <= 80),
    is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS credit_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    profile_label TEXT NOT NULL DEFAULT 'Primary Credit Profile' CHECK (length(trim(profile_label)) > 0 AND length(profile_label) <= 100),
    self_reported_score INTEGER CHECK (self_reported_score IS NULL OR (self_reported_score >= 300 AND self_reported_score <= 900)),
    total_credit_limit REAL NOT NULL CHECK (total_credit_limit >= 0),
    outstanding_balance REAL NOT NULL CHECK (outstanding_balance >= 0),
    accounts_count INTEGER CHECK (accounts_count IS NULL OR accounts_count >= 0),
    missed_payments_12m INTEGER NOT NULL DEFAULT 0 CHECK (missed_payments_12m >= 0),
    has_overdue_payment INTEGER NOT NULL DEFAULT 0 CHECK (has_overdue_payment IN (0, 1)),
    recent_enquiries_6m INTEGER NOT NULL DEFAULT 0 CHECK (recent_enquiries_6m >= 0),
    oldest_account_months INTEGER CHECK (oldest_account_months IS NULL OR oldest_account_months >= 0),
    has_unfamiliar_account INTEGER NOT NULL DEFAULT 0 CHECK (has_unfamiliar_account IN (0, 1)),
    uses_autopay INTEGER CHECK (uses_autopay IS NULL OR uses_autopay IN (0, 1)),
    accounts_json TEXT,
    notes TEXT CHECK (notes IS NULL OR length(notes) <= 500),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES user_profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS credit_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    credit_profile_id INTEGER NOT NULL,
    utilisation_pct REAL CHECK (utilisation_pct IS NULL OR utilisation_pct >= 0),
    utilisation_band TEXT NOT NULL,
    paydown_to_30_pct REAL NOT NULL DEFAULT 0 CHECK (paydown_to_30_pct >= 0),
    paydown_to_10_pct REAL NOT NULL DEFAULT 0 CHECK (paydown_to_10_pct >= 0),
    payment_risk_level TEXT NOT NULL CHECK (payment_risk_level IN ('Low', 'Moderate', 'High', 'Critical')),
    enquiry_risk_level TEXT NOT NULL CHECK (enquiry_risk_level IN ('Low', 'Moderate', 'High', 'Critical')),
    overall_risk_level TEXT NOT NULL CHECK (overall_risk_level IN ('Low', 'Moderate', 'High', 'Critical')),
    risk_flag_count INTEGER NOT NULL DEFAULT 0 CHECK (risk_flag_count >= 0),
    profile_completeness_pct INTEGER NOT NULL DEFAULT 0 CHECK (profile_completeness_pct >= 0 AND profile_completeness_pct <= 100),
    calculated_at TEXT NOT NULL,
    FOREIGN KEY (credit_profile_id) REFERENCES credit_profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recommendations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    credit_profile_id INTEGER NOT NULL,
    rule_code TEXT NOT NULL CHECK (length(trim(rule_code)) > 0),
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    priority TEXT NOT NULL CHECK (priority IN ('critical', 'high', 'medium', 'low')),
    priority_rank INTEGER NOT NULL CHECK (priority_rank >= 1),
    identified_issue TEXT NOT NULL,
    explanation TEXT NOT NULL,
    recommended_action TEXT NOT NULL,
    expected_benefit TEXT NOT NULL,
    disclaimer TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL,
    FOREIGN KEY (credit_profile_id) REFERENCES credit_profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS improvement_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recommendation_id INTEGER NOT NULL UNIQUE,
    credit_profile_id INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
    user_note TEXT CHECK (user_note IS NULL OR length(user_note) <= 500),
    completed_at TEXT,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (recommendation_id) REFERENCES recommendations(id) ON DELETE CASCADE,
    FOREIGN KEY (credit_profile_id) REFERENCES credit_profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS progress_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    credit_profile_id INTEGER NOT NULL,
    utilisation_pct REAL CHECK (utilisation_pct IS NULL OR utilisation_pct >= 0),
    outstanding_balance REAL NOT NULL CHECK (outstanding_balance >= 0),
    total_credit_limit REAL NOT NULL CHECK (total_credit_limit >= 0),
    missed_payments_12m INTEGER NOT NULL DEFAULT 0 CHECK (missed_payments_12m >= 0),
    recent_enquiries_6m INTEGER NOT NULL DEFAULT 0 CHECK (recent_enquiries_6m >= 0),
    overall_risk_level TEXT NOT NULL CHECK (overall_risk_level IN ('Low', 'Moderate', 'High', 'Critical')),
    completed_tasks_count INTEGER NOT NULL DEFAULT 0 CHECK (completed_tasks_count >= 0),
    total_tasks_count INTEGER NOT NULL DEFAULT 0 CHECK (total_tasks_count >= 0),
    label TEXT NOT NULL,
    recorded_at TEXT NOT NULL,
    FOREIGN KEY (credit_profile_id) REFERENCES credit_profiles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_credit_profiles_user_id
    ON credit_profiles(user_id);

CREATE INDEX IF NOT EXISTS idx_credit_metrics_profile_time
    ON credit_metrics(credit_profile_id, calculated_at);

CREATE INDEX IF NOT EXISTS idx_recommendations_profile_active_rank
    ON recommendations(credit_profile_id, is_active, priority_rank);

CREATE INDEX IF NOT EXISTS idx_improvement_tasks_profile_status
    ON improvement_tasks(credit_profile_id, status);

CREATE INDEX IF NOT EXISTS idx_progress_history_profile_time
    ON progress_history(credit_profile_id, recorded_at);
"""


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def connect_db(db_path: str) -> sqlite3.Connection:
    """Open a SQLite connection with foreign keys enabled and dict-like rows."""
    if db_path != ":memory:":
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    if db_path != ":memory:":
        conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def get_db() -> sqlite3.Connection:
    """Return a request-scoped SQLite connection (or shared connection for :memory:)."""
    memory_conn = current_app.extensions.get("memory_db")
    if memory_conn is not None:
        return memory_conn

    if "db" not in g:
        g.db = connect_db(current_app.config["DB_PATH"])
    return g.db


def close_db(_exc: BaseException | None = None) -> None:
    """Close the request-scoped SQLite connection if open."""
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db(db_path: str) -> None:
    """Initialise the database schema idempotently."""
    conn = connect_db(db_path)
    try:
        conn.executescript(SCHEMA_SQL)
        conn.commit()
    finally:
        conn.close()


def init_app(app: Flask) -> None:
    """Register DB teardown and initialise schema for the Flask app."""
    app.teardown_appcontext(close_db)
    db_path = app.config["DB_PATH"]
    if db_path == ":memory:":
        conn = connect_db(":memory:")
        conn.executescript(SCHEMA_SQL)
        conn.commit()
        app.extensions["memory_db"] = conn
    else:
        init_db(db_path)


def get_active_profile_row(conn: sqlite3.Connection) -> sqlite3.Row | None:
    """Fetch the most recently updated active credit profile with user metadata."""
    return conn.execute(
        """
        SELECT
            cp.*,
            up.display_name,
            up.is_demo
        FROM credit_profiles cp
        JOIN user_profiles up ON up.id = cp.user_id
        ORDER BY cp.updated_at DESC, cp.id DESC
        LIMIT 1
        """
    ).fetchone()


def get_profile_row_by_id(conn: sqlite3.Connection, profile_id: int) -> sqlite3.Row | None:
    """Fetch a specific credit profile joined with user metadata."""
    return conn.execute(
        """
        SELECT
            cp.*,
            up.display_name,
            up.is_demo
        FROM credit_profiles cp
        JOIN user_profiles up ON up.id = cp.user_id
        WHERE cp.id = ?
        """,
        (profile_id,),
    ).fetchone()


def serialize_profile_row(row: sqlite3.Row) -> dict[str, Any]:
    """Convert a joined credit_profiles + user_profiles row into an API dict."""
    import json

    accounts: list[dict[str, Any]] = []
    if row["accounts_json"]:
        try:
            parsed = json.loads(row["accounts_json"])
            if isinstance(parsed, list):
                accounts = parsed
        except json.JSONDecodeError:
            accounts = []

    uses_autopay_raw = row["uses_autopay"]
    uses_autopay = None if uses_autopay_raw is None else bool(uses_autopay_raw)

    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "display_name": row["display_name"],
        "is_demo": bool(row["is_demo"]),
        "profile_label": row["profile_label"],
        "self_reported_score": row["self_reported_score"],
        "total_credit_limit": float(row["total_credit_limit"]),
        "outstanding_balance": float(row["outstanding_balance"]),
        "accounts_count": row["accounts_count"],
        "missed_payments_12m": int(row["missed_payments_12m"]),
        "has_overdue_payment": bool(row["has_overdue_payment"]),
        "recent_enquiries_6m": int(row["recent_enquiries_6m"]),
        "oldest_account_months": row["oldest_account_months"],
        "has_unfamiliar_account": bool(row["has_unfamiliar_account"]),
        "uses_autopay": uses_autopay,
        "accounts": accounts,
        "notes": row["notes"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }

