"""Analysis execution and aggregated dashboard endpoints."""

from __future__ import annotations

from flask import Blueprint, request

from db import (
    get_active_profile_row,
    get_db,
    get_profile_row_by_id,
    serialize_profile_row,
)
from responses import error_response, success_response
from services.analyzer import (
    fetch_active_recommendations,
    get_tasks_summary,
    run_analysis,
    run_preview_analysis,
)
from services.calculator import compute_metrics
from validators import ValidationError, validate_profile_payload

analysis_bp = Blueprint("analysis", __name__)


@analysis_bp.post("/api/analyze")
def analyze_profile():
    """Re-run the analysis engine on the saved active profile or preview an inline payload."""
    conn = get_db()

    if request.data and request.data.strip():
        if not request.is_json:
            raise ValidationError("Request Content-Type must be application/json.")
        body = request.get_json(silent=True)
        if body is None or not isinstance(body, dict):
            raise ValidationError("Malformed JSON payload.")

        # Support targeting a saved profile by ID or previewing an inline payload without saving.
        if set(body.keys()) == {"profile_id"}:
            profile_id = body["profile_id"]
            if isinstance(profile_id, bool) or not isinstance(profile_id, int) or profile_id <= 0:
                raise ValidationError(
                    "Invalid profile_id.",
                    details={"profile_id": "Must be a positive integer."},
                )
            row = get_profile_row_by_id(conn, profile_id)
            if row is None:
                return error_response(
                    "PROFILE_NOT_FOUND",
                    f"Credit profile {profile_id} was not found.",
                    status_code=404,
                )
            result = run_analysis(conn, profile_id, snapshot_label="Analysis Re-run")
            return success_response(result, status_code=200, is_demo=result["profile"]["is_demo"])

        if body:
            validated = validate_profile_payload(body)
            preview_result = run_preview_analysis(validated)
            return success_response(preview_result, status_code=200, is_demo=False)

    active = get_active_profile_row(conn)
    if active is None:
        return error_response(
            "PROFILE_NOT_FOUND",
            "No active credit profile found to analyse. Create a profile first.",
            status_code=404,
        )

    result = run_analysis(conn, int(active["id"]), snapshot_label="Analysis Re-run")
    return success_response(result, status_code=200, is_demo=result["profile"]["is_demo"])


@analysis_bp.get("/api/dashboard")
def get_dashboard():
    """Return aggregated dashboard payload for the active credit profile."""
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

    latest_metric_row = conn.execute(
        """
        SELECT *
        FROM credit_metrics
        WHERE credit_profile_id = ?
        ORDER BY id DESC
        LIMIT 1
        """,
        (profile_id,),
    ).fetchone()

    computed = compute_metrics(profile)
    if latest_metric_row is not None:
        metrics = {
            **computed,
            "utilisation_pct": latest_metric_row["utilisation_pct"],
            "utilisation_band": latest_metric_row["utilisation_band"],
            "paydown_to_30_pct": float(latest_metric_row["paydown_to_30_pct"]),
            "paydown_to_10_pct": float(latest_metric_row["paydown_to_10_pct"]),
            "payment_risk_level": latest_metric_row["payment_risk_level"],
            "enquiry_risk_level": latest_metric_row["enquiry_risk_level"],
            "overall_risk_level": latest_metric_row["overall_risk_level"],
            "risk_flag_count": int(latest_metric_row["risk_flag_count"]),
            "profile_completeness_pct": int(latest_metric_row["profile_completeness_pct"]),
            "calculated_at": latest_metric_row["calculated_at"],
        }
    else:
        metrics = {**computed, "calculated_at": profile["updated_at"]}

    tasks_summary = get_tasks_summary(conn, profile_id)
    top_recommendations = fetch_active_recommendations(conn, profile_id, limit=3)

    progress_rows = conn.execute(
        """
        SELECT
            id,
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
        LIMIT 10
        """,
        (profile_id,),
    ).fetchall()

    recent_progress = [
        {
            "id": p["id"],
            "utilisation_pct": p["utilisation_pct"],
            "outstanding_balance": float(p["outstanding_balance"]),
            "total_credit_limit": float(p["total_credit_limit"]),
            "missed_payments_12m": int(p["missed_payments_12m"]),
            "recent_enquiries_6m": int(p["recent_enquiries_6m"]),
            "overall_risk_level": p["overall_risk_level"],
            "completed_tasks_count": int(p["completed_tasks_count"]),
            "total_tasks_count": int(p["total_tasks_count"]),
            "label": p["label"],
            "recorded_at": p["recorded_at"],
        }
        for p in progress_rows
    ]

    return success_response(
        {
            "profile": profile,
            "metrics": metrics,
            "tasks_summary": tasks_summary,
            "top_recommendations": top_recommendations,
            "recent_progress": recent_progress,
        },
        status_code=200,
        is_demo=profile["is_demo"],
    )

