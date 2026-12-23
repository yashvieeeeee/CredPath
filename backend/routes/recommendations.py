"""Recommendations listing and improvement task status update endpoints."""

from __future__ import annotations

from flask import Blueprint, request

from db import get_active_profile_row, get_db, serialize_profile_row, utc_now_iso
from responses import error_response, success_response
from services.analyzer import (
    fetch_active_recommendations,
    get_tasks_summary,
    record_progress_snapshot,
)
from validators import (
    ValidationError,
    validate_action_update_payload,
    validate_recommendation_filters,
)

recommendations_bp = Blueprint("recommendations", __name__)


@recommendations_bp.get("/api/recommendations")
def list_recommendations():
    """Return prioritised active recommendations joined with improvement task state."""
    priority_filter, status_filter = validate_recommendation_filters(
        request.args.get("priority"),
        request.args.get("status"),
    )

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

    items = fetch_active_recommendations(
        conn,
        profile_id,
        priority=priority_filter,
        status=status_filter,
    )
    tasks_summary = get_tasks_summary(conn, profile_id)

    return success_response(
        {
            "recommendations": items,
            "tasks_summary": tasks_summary,
            "filters": {
                "priority": priority_filter,
                "status": status_filter,
            },
        },
        status_code=200,
        is_demo=profile["is_demo"],
    )


@recommendations_bp.patch("/api/actions/<int:task_id>")
def update_action(task_id: int):
    """Update an improvement task status and/or optional user note."""
    if not request.is_json:
        raise ValidationError("Request Content-Type must be application/json.")
    payload = request.get_json(silent=True)
    if payload is None:
        raise ValidationError("Malformed JSON payload.")

    updates = validate_action_update_payload(payload)
    conn = get_db()

    existing = conn.execute(
        """
        SELECT
            t.id AS task_id,
            t.recommendation_id,
            t.credit_profile_id,
            t.status,
            t.user_note,
            t.completed_at,
            r.rule_code,
            r.title,
            up.is_demo
        FROM improvement_tasks t
        JOIN recommendations r ON r.id = t.recommendation_id
        JOIN credit_profiles cp ON cp.id = t.credit_profile_id
        JOIN user_profiles up ON up.id = cp.user_id
        WHERE t.id = ?
        """,
        (task_id,),
    ).fetchone()

    if existing is None:
        return error_response(
            "TASK_NOT_FOUND",
            f"Improvement task {task_id} was not found.",
            status_code=404,
        )

    now = utc_now_iso()
    new_status = updates.get("status", existing["status"])
    new_note = updates["user_note"] if "user_note" in updates else existing["user_note"]
    status_changed = new_status != existing["status"]

    if new_status == "completed":
        completed_at = existing["completed_at"] if existing["status"] == "completed" else now
    else:
        completed_at = None

    conn.execute(
        """
        UPDATE improvement_tasks
        SET status = ?, user_note = ?, completed_at = ?, updated_at = ?
        WHERE id = ?
        """,
        (new_status, new_note, completed_at, now, task_id),
    )

    profile_id = int(existing["credit_profile_id"])
    snapshot = None
    if status_changed:
        snapshot = record_progress_snapshot(
            conn,
            profile_id,
            f"Task marked {new_status.replace('_', ' ')}",
            recorded_at=now,
        )

    conn.commit()
    tasks_summary = get_tasks_summary(conn, profile_id)

    return success_response(
        {
            "task": {
                "task_id": task_id,
                "recommendation_id": existing["recommendation_id"],
                "rule_code": existing["rule_code"],
                "title": existing["title"],
                "status": new_status,
                "user_note": new_note,
                "completed_at": completed_at,
                "updated_at": now,
            },
            "tasks_summary": tasks_summary,
            "snapshot": snapshot,
        },
        status_code=200,
        is_demo=bool(existing["is_demo"]),
    )

