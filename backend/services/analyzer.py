"""Orchestrates profile analysis, recommendation persistence, task preservation, and snapshots."""

from __future__ import annotations

import sqlite3
from typing import Any

from db import get_profile_row_by_id, serialize_profile_row, utc_now_iso
from services.calculator import compute_metrics
from services.recommender import generate_recommendations


def run_preview_analysis(profile_dict: dict[str, Any]) -> dict[str, Any]:
    """Run calculation and recommendation engine without touching the database."""
    metrics = compute_metrics(profile_dict)
    recommendations = generate_recommendations(profile_dict, metrics)
    return {
        "metrics": metrics,
        "recommendations": recommendations,
        "tasks_summary": {
            "total": len(recommendations),
            "pending": len(recommendations),
            "in_progress": 0,
            "completed": 0,
            "completion_pct": 0,
        },
        "preview": True,
    }


def _fetch_existing_tasks_by_rule_code(
    conn: sqlite3.Connection,
    credit_profile_id: int,
) -> dict[str, dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT
            r.rule_code,
            t.status,
            t.user_note,
            t.completed_at
        FROM recommendations r
        JOIN improvement_tasks t ON t.recommendation_id = r.id
        WHERE r.credit_profile_id = ? AND r.is_active = 1
        """,
        (credit_profile_id,),
    ).fetchall()
    return {
        row["rule_code"]: {
            "status": row["status"],
            "user_note": row["user_note"],
            "completed_at": row["completed_at"],
        }
        for row in rows
    }


def get_tasks_summary(conn: sqlite3.Connection, credit_profile_id: int) -> dict[str, int]:
    """Compute live active task counts and completion percentage for a profile."""
    rows = conn.execute(
        """
        SELECT t.status, COUNT(*) AS cnt
        FROM improvement_tasks t
        JOIN recommendations r ON r.id = t.recommendation_id
        WHERE t.credit_profile_id = ? AND r.is_active = 1
        GROUP BY t.status
        """,
        (credit_profile_id,),
    ).fetchall()

    counts = {"pending": 0, "in_progress": 0, "completed": 0}
    for row in rows:
        if row["status"] in counts:
            counts[row["status"]] = int(row["cnt"])

    total = counts["pending"] + counts["in_progress"] + counts["completed"]
    completion_pct = int(round((counts["completed"] / total) * 100)) if total > 0 else 0
    return {
        "total": total,
        "pending": counts["pending"],
        "in_progress": counts["in_progress"],
        "completed": counts["completed"],
        "completion_pct": completion_pct,
    }


def record_progress_snapshot(
    conn: sqlite3.Connection,
    profile_id: int,
    label: str,
    *,
    recorded_at: str | None = None,
) -> dict[str, Any]:
    """Append a dated snapshot to progress_history using latest profile/metrics/task counts."""
    profile_row = conn.execute(
        """
        SELECT total_credit_limit, outstanding_balance, missed_payments_12m, recent_enquiries_6m
        FROM credit_profiles
        WHERE id = ?
        """,
        (profile_id,),
    ).fetchone()
    metric_row = conn.execute(
        """
        SELECT utilisation_pct, overall_risk_level
        FROM credit_metrics
        WHERE credit_profile_id = ?
        ORDER BY id DESC
        LIMIT 1
        """,
        (profile_id,),
    ).fetchone()

    tasks_summary = get_tasks_summary(conn, profile_id)
    ts = recorded_at or utc_now_iso()

    cursor = conn.execute(
        """
        INSERT INTO progress_history (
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
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            profile_id,
            metric_row["utilisation_pct"] if metric_row else None,
            profile_row["outstanding_balance"],
            profile_row["total_credit_limit"],
            profile_row["missed_payments_12m"],
            profile_row["recent_enquiries_6m"],
            metric_row["overall_risk_level"] if metric_row else "Low",
            tasks_summary["completed"],
            tasks_summary["total"],
            label,
            ts,
        ),
    )

    return {
        "id": cursor.lastrowid,
        "credit_profile_id": profile_id,
        "utilisation_pct": metric_row["utilisation_pct"] if metric_row else None,
        "outstanding_balance": float(profile_row["outstanding_balance"]),
        "total_credit_limit": float(profile_row["total_credit_limit"]),
        "missed_payments_12m": int(profile_row["missed_payments_12m"]),
        "recent_enquiries_6m": int(profile_row["recent_enquiries_6m"]),
        "overall_risk_level": metric_row["overall_risk_level"] if metric_row else "Low",
        "completed_tasks_count": tasks_summary["completed"],
        "total_tasks_count": tasks_summary["total"],
        "label": label,
        "recorded_at": ts,
    }


def fetch_active_recommendations(
    conn: sqlite3.Connection,
    credit_profile_id: int,
    *,
    priority: str | None = None,
    status: str | None = None,
    limit: int | None = None,
) -> list[dict[str, Any]]:
    """Fetch active recommendations joined with their improvement task status."""
    query = """
        SELECT
            r.id AS recommendation_id,
            t.id AS task_id,
            r.rule_code,
            r.title,
            r.category,
            r.priority,
            r.priority_rank,
            r.identified_issue,
            r.explanation,
            r.recommended_action,
            r.expected_benefit,
            r.disclaimer,
            r.created_at,
            t.status,
            t.user_note,
            t.completed_at,
            t.updated_at
        FROM recommendations r
        JOIN improvement_tasks t ON t.recommendation_id = r.id
        WHERE r.credit_profile_id = ? AND r.is_active = 1
    """
    params: list[Any] = [credit_profile_id]

    if priority:
        query += " AND r.priority = ?"
        params.append(priority)
    if status:
        query += " AND t.status = ?"
        params.append(status)

    query += " ORDER BY r.priority_rank ASC, r.id ASC"
    if limit is not None:
        query += " LIMIT ?"
        params.append(limit)

    rows = conn.execute(query, params).fetchall()
    return [
        {
            "recommendation_id": row["recommendation_id"],
            "task_id": row["task_id"],
            "rule_code": row["rule_code"],
            "title": row["title"],
            "category": row["category"],
            "priority": row["priority"],
            "priority_rank": int(row["priority_rank"]),
            "identified_issue": row["identified_issue"],
            "explanation": row["explanation"],
            "recommended_action": row["recommended_action"],
            "expected_benefit": row["expected_benefit"],
            "disclaimer": row["disclaimer"],
            "status": row["status"],
            "user_note": row["user_note"],
            "completed_at": row["completed_at"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }
        for row in rows
    ]


def run_analysis(
    conn: sqlite3.Connection,
    credit_profile_id: int,
    *,
    snapshot_label: str = "Analysis Completed",
) -> dict[str, Any]:
    """Run metrics & recommendations for a saved profile, preserve task status, and log snapshot."""
    row = get_profile_row_by_id(conn, credit_profile_id)
    if row is None:
        raise ValueError(f"Credit profile {credit_profile_id} not found.")

    profile_dict = serialize_profile_row(row)
    metrics = compute_metrics(profile_dict)
    generated_recs = generate_recommendations(profile_dict, metrics)
    now = utc_now_iso()

    # Preserve existing task statuses & notes across re-analysis by stable rule_code.
    existing_tasks = _fetch_existing_tasks_by_rule_code(conn, credit_profile_id)

    conn.execute(
        """
        INSERT INTO credit_metrics (
            credit_profile_id,
            utilisation_pct,
            utilisation_band,
            paydown_to_30_pct,
            paydown_to_10_pct,
            payment_risk_level,
            enquiry_risk_level,
            overall_risk_level,
            risk_flag_count,
            profile_completeness_pct,
            calculated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            credit_profile_id,
            metrics["utilisation_pct"],
            metrics["utilisation_band"],
            metrics["paydown_to_30_pct"],
            metrics["paydown_to_10_pct"],
            metrics["payment_risk_level"],
            metrics["enquiry_risk_level"],
            metrics["overall_risk_level"],
            metrics["risk_flag_count"],
            metrics["profile_completeness_pct"],
            now,
        ),
    )

    # Mark previous recommendation rows inactive (keeps historical audit trail intact).
    conn.execute(
        "UPDATE recommendations SET is_active = 0 WHERE credit_profile_id = ? AND is_active = 1",
        (credit_profile_id,),
    )

    for rec in generated_recs:
        rec_cursor = conn.execute(
            """
            INSERT INTO recommendations (
                credit_profile_id,
                rule_code,
                title,
                category,
                priority,
                priority_rank,
                identified_issue,
                explanation,
                recommended_action,
                expected_benefit,
                disclaimer,
                is_active,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                credit_profile_id,
                rec["rule_code"],
                rec["title"],
                rec["category"],
                rec["priority"],
                rec["priority_rank"],
                rec["identified_issue"],
                rec["explanation"],
                rec["recommended_action"],
                rec["expected_benefit"],
                rec["disclaimer"],
                now,
            ),
        )
        rec_id = rec_cursor.lastrowid

        prev = existing_tasks.get(rec["rule_code"])
        status = prev["status"] if prev else "pending"
        user_note = prev["user_note"] if prev else None
        completed_at = prev["completed_at"] if prev else None

        conn.execute(
            """
            INSERT INTO improvement_tasks (
                recommendation_id,
                credit_profile_id,
                status,
                user_note,
                completed_at,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (rec_id, credit_profile_id, status, user_note, completed_at, now),
        )

    snapshot = record_progress_snapshot(conn, credit_profile_id, snapshot_label, recorded_at=now)
    conn.commit()

    active_recs = fetch_active_recommendations(conn, credit_profile_id)
    tasks_summary = get_tasks_summary(conn, credit_profile_id)

    return {
        "profile": profile_dict,
        "metrics": {**metrics, "calculated_at": now},
        "recommendations": active_recs,
        "tasks_summary": tasks_summary,
        "snapshot": snapshot,
    }

