"""Profile management and clearly labelled demo profile endpoints."""

from __future__ import annotations

import json

from flask import Blueprint, request

from db import (
    get_active_profile_row,
    get_db,
    serialize_profile_row,
    utc_now_iso,
)
from responses import error_response, success_response
from seed import DEMO_PROFILES, get_demo_profile
from services.analyzer import run_analysis
from validators import ValidationError, validate_profile_payload

profile_bp = Blueprint("profile", __name__)


def _parse_json_body(*, allow_empty: bool = False) -> dict | None:
    if allow_empty and (not request.data or not request.data.strip()):
        return None
    if not request.is_json:
        raise ValidationError("Request Content-Type must be application/json.")
    data = request.get_json(silent=True)
    if data is None:
        raise ValidationError("Malformed JSON payload.")
    return data


@profile_bp.get("/api/profile")
def get_profile():
    """Retrieve the currently active credit profile."""
    conn = get_db()
    row = get_active_profile_row(conn)
    if row is None:
        return error_response(
            "PROFILE_NOT_FOUND",
            "No active credit profile found. Create a profile or load a sample demo profile.",
            status_code=404,
        )

    profile = serialize_profile_row(row)
    return success_response(profile, status_code=200, is_demo=profile["is_demo"])


@profile_bp.post("/api/profile")
def upsert_profile():
    """Create or update the active non-demo credit profile, run analysis, and log a snapshot."""
    payload = _parse_json_body(allow_empty=False)
    cleaned = validate_profile_payload(payload)

    conn = get_db()
    now = utc_now_iso()
    accounts_json = json.dumps(cleaned["accounts"]) if cleaned["accounts"] else None

    existing = get_active_profile_row(conn)

    if existing is not None and not bool(existing["is_demo"]):
        # Update the active non-demo profile in place so task states & progress history persist.
        profile_id = int(existing["id"])
        user_id = int(existing["user_id"])

        conn.execute(
            """
            UPDATE user_profiles
            SET display_name = ?, updated_at = ?
            WHERE id = ?
            """,
            (cleaned["display_name"], now, user_id),
        )
        conn.execute(
            """
            UPDATE credit_profiles
            SET
                profile_label = ?,
                self_reported_score = ?,
                total_credit_limit = ?,
                outstanding_balance = ?,
                accounts_count = ?,
                missed_payments_12m = ?,
                has_overdue_payment = ?,
                recent_enquiries_6m = ?,
                oldest_account_months = ?,
                has_unfamiliar_account = ?,
                uses_autopay = ?,
                accounts_json = ?,
                notes = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (
                cleaned["profile_label"],
                cleaned["self_reported_score"],
                cleaned["total_credit_limit"],
                cleaned["outstanding_balance"],
                cleaned["accounts_count"],
                cleaned["missed_payments_12m"],
                int(cleaned["has_overdue_payment"]),
                cleaned["recent_enquiries_6m"],
                cleaned["oldest_account_months"],
                int(cleaned["has_unfamiliar_account"]),
                None if cleaned["uses_autopay"] is None else int(cleaned["uses_autopay"]),
                accounts_json,
                cleaned["notes"],
                now,
                profile_id,
            ),
        )
        conn.commit()
        status_code = 200
        snapshot_label = "Profile Updated"
    else:
        # Create a brand-new non-demo workspace profile.
        user_cursor = conn.execute(
            """
            INSERT INTO user_profiles (display_name, is_demo, created_at, updated_at)
            VALUES (?, 0, ?, ?)
            """,
            (cleaned["display_name"], now, now),
        )
        user_id = int(user_cursor.lastrowid)

        profile_cursor = conn.execute(
            """
            INSERT INTO credit_profiles (
                user_id,
                profile_label,
                self_reported_score,
                total_credit_limit,
                outstanding_balance,
                accounts_count,
                missed_payments_12m,
                has_overdue_payment,
                recent_enquiries_6m,
                oldest_account_months,
                has_unfamiliar_account,
                uses_autopay,
                accounts_json,
                notes,
                created_at,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                cleaned["profile_label"],
                cleaned["self_reported_score"],
                cleaned["total_credit_limit"],
                cleaned["outstanding_balance"],
                cleaned["accounts_count"],
                cleaned["missed_payments_12m"],
                int(cleaned["has_overdue_payment"]),
                cleaned["recent_enquiries_6m"],
                cleaned["oldest_account_months"],
                int(cleaned["has_unfamiliar_account"]),
                None if cleaned["uses_autopay"] is None else int(cleaned["uses_autopay"]),
                accounts_json,
                cleaned["notes"],
                now,
                now,
            ),
        )
        profile_id = int(profile_cursor.lastrowid)
        conn.commit()
        status_code = 201
        snapshot_label = "Initial Profile Created"

    analysis = run_analysis(conn, profile_id, snapshot_label=snapshot_label)
    return success_response(analysis, status_code=status_code, is_demo=False)


@profile_bp.post("/api/profile/demo")
def load_demo_profile():
    """Load a clearly labelled sample/demo profile, run analysis, and return full summary."""
    body = _parse_json_body(allow_empty=True)
    persona = None
    if body is not None:
        if not isinstance(body, dict):
            raise ValidationError("Request body must be a JSON object.")
        raw_persona = body.get("persona")
        if raw_persona is not None:
            if not isinstance(raw_persona, str) or raw_persona.strip().lower() not in DEMO_PROFILES:
                raise ValidationError(
                    "Invalid demo persona.",
                    details={"persona": f"Must be one of: {', '.join(sorted(DEMO_PROFILES))}."},
                )
            persona = raw_persona.strip().lower()

    demo_data = get_demo_profile(persona)
    validated = validate_profile_payload(demo_data)

    conn = get_db()
    now = utc_now_iso()
    accounts_json = json.dumps(validated["accounts"]) if validated["accounts"] else None

    user_cursor = conn.execute(
        """
        INSERT INTO user_profiles (display_name, is_demo, created_at, updated_at)
        VALUES (?, 1, ?, ?)
        """,
        (validated["display_name"], now, now),
    )
    user_id = int(user_cursor.lastrowid)

    profile_cursor = conn.execute(
        """
        INSERT INTO credit_profiles (
            user_id,
            profile_label,
            self_reported_score,
            total_credit_limit,
            outstanding_balance,
            accounts_count,
            missed_payments_12m,
            has_overdue_payment,
            recent_enquiries_6m,
            oldest_account_months,
            has_unfamiliar_account,
            uses_autopay,
            accounts_json,
            notes,
            created_at,
            updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            user_id,
            validated["profile_label"],
            validated["self_reported_score"],
            validated["total_credit_limit"],
            validated["outstanding_balance"],
            validated["accounts_count"],
            validated["missed_payments_12m"],
            int(validated["has_overdue_payment"]),
            validated["recent_enquiries_6m"],
            validated["oldest_account_months"],
            int(validated["has_unfamiliar_account"]),
            None if validated["uses_autopay"] is None else int(validated["uses_autopay"]),
            accounts_json,
            validated["notes"],
            now,
            now,
        ),
    )
    profile_id = int(profile_cursor.lastrowid)
    conn.commit()

    analysis = run_analysis(conn, profile_id, snapshot_label="Demo Profile Loaded")
    return success_response(
        analysis,
        status_code=201,
        is_demo=True,
        extra_meta={"available_personas": sorted(DEMO_PROFILES.keys())},
    )

