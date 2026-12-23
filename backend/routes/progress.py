"""Progress history timeline endpoint."""

from __future__ import annotations

from flask import Blueprint

from db import get_active_profile_row, get_db, serialize_profile_row
from responses import error_response, success_response

progress_bp = Blueprint("progress", __name__)


@progress_bp.get("/api/progress")
def get_progress():
    """Return chronological progress history snapshots for the active profile."""
    conn = get_db()
    row = get_active_profile_row(conn)
    if row is None:
        return error_response(
            "PROFILE_NOT_FOUND",
            "No active credit profile found. Create a profile or load a demo profile.",
            status_code=404,
        )

    profile = serialize_profile_row(row)
    profile_id = int(profile["id"])

    rows = conn.execute(
        """
        SELECT
            id,
            credit_profile_id,
            utilisation_pct,
            outstanding_balance,
            total_credit_limit,
            missed_payments_12m,
            recent_enquiries_6m,
            overall_risk_level,
            completed_tasks_count,
            total_tasks_count,
            label,
            recorded_at
        FROM progress_history
        WHERE credit_profile_id = ?
        ORDER BY recorded_at ASC, id ASC
        """,
        (profile_id,),
    ).fetchall()

    snapshots = [
        {
            "id": r["id"],
            "credit_profile_id": r["credit_profile_id"],
            "utilisation_pct": r["utilisation_pct"],
            "outstanding_balance": float(r["outstanding_balance"]),
            "total_credit_limit": float(r["total_credit_limit"]),
            "missed_payments_12m": int(r["missed_payments_12m"]),
            "recent_enquiries_6m": int(r["recent_enquiries_6m"]),
            "overall_risk_level": r["overall_risk_level"],
            "completed_tasks_count": int(r["completed_tasks_count"]),
            "total_tasks_count": int(r["total_tasks_count"]),
            "label": r["label"],
            "recorded_at": r["recorded_at"],
        }
        for r in rows
    ]

    return success_response(
        {
            "profile_id": profile_id,
            "snapshots": snapshots,
            "count": len(snapshots),
        },
        status_code=200,
        is_demo=profile["is_demo"],
    )

