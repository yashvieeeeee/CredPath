"""Integration tests for Flask API endpoints, validation, SQLite persistence, and constraints."""

from __future__ import annotations

import sqlite3

import pytest

from db import connect_db


class TestHealthAndErrors:
    def test_health_check_ok(self, client):
        resp = client.get("/api/health")
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["success"] is True
        assert body["data"]["status"] == "ok"
        assert body["data"]["database"] == "connected"
        assert "disclaimer" in body["meta"]

    def test_empty_workspace_returns_404_with_envelope(self, client):
        for path in ("/api/profile", "/api/dashboard", "/api/recommendations", "/api/progress"):
            resp = client.get(path)
            assert resp.status_code == 404
            body = resp.get_json()
            assert body["success"] is False
            assert body["error"]["code"] == "PROFILE_NOT_FOUND"

    def test_method_not_allowed_returns_json(self, client):
        resp = client.delete("/api/health")
        assert resp.status_code == 405
        body = resp.get_json()
        assert body["success"] is False
        assert body["error"]["code"] == "METHOD_NOT_ALLOWED"

    def test_cors_header_for_allowed_origin(self, client):
        resp = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
        assert resp.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"

    def test_in_memory_db_mode_works_across_requests(self):
        from app import create_app

        mem_app = create_app({"TESTING": True, "DB_PATH": ":memory:"})
        mem_client = mem_app.test_client()
        assert mem_client.get("/api/health").status_code == 200
        assert mem_client.post("/api/profile/demo").status_code == 201
        assert mem_client.get("/api/dashboard").status_code == 200


class TestProfilePersistenceAndFlow:
    def test_create_update_analyze_and_progress_persistence(self, client, valid_profile_payload):
        # Create
        create_resp = client.post("/api/profile", json=valid_profile_payload)
        assert create_resp.status_code == 201
        created = create_resp.get_json()
        assert created["success"] is True
        assert created["meta"]["is_demo"] is False
        profile_id = created["data"]["profile"]["id"]
        assert created["data"]["metrics"]["utilisation_pct"] == 76.7
        assert created["data"]["metrics"]["paydown_to_30_pct"] == 28000.0

        # Retrieve profile
        get_resp = client.get("/api/profile")
        assert get_resp.status_code == 200
        assert get_resp.get_json()["data"]["id"] == profile_id

        # Dashboard
        dash_resp = client.get("/api/dashboard")
        assert dash_resp.status_code == 200
        dash = dash_resp.get_json()["data"]
        assert len(dash["top_recommendations"]) <= 3
        assert dash["tasks_summary"]["total"] >= 1

        # Update task status to completed on HIGH_UTILISATION
        recs_resp = client.get("/api/recommendations")
        assert recs_resp.status_code == 200
        recs = recs_resp.get_json()["data"]["recommendations"]
        high_util_rec = next(r for r in recs if r["rule_code"] == "HIGH_UTILISATION")

        patch_resp = client.patch(
            f"/api/actions/{high_util_rec['task_id']}",
            json={"status": "completed", "user_note": "Paid ₹20,000 before statement date."},
        )
        assert patch_resp.status_code == 200
        patched = patch_resp.get_json()["data"]
        assert patched["task"]["status"] == "completed"
        assert patched["task"]["user_note"] == "Paid ₹20,000 before statement date."
        assert patched["tasks_summary"]["completed"] == 1
        assert patched["snapshot"] is not None

        # Re-analyse preserves task completion status for unchanged rule_code
        reanalyze = client.post("/api/analyze")
        assert reanalyze.status_code == 200
        re_recs = reanalyze.get_json()["data"]["recommendations"]
        preserved = next(r for r in re_recs if r["rule_code"] == "HIGH_UTILISATION")
        assert preserved["status"] == "completed"
        assert preserved["user_note"] == "Paid ₹20,000 before statement date."

        # Update profile (lower balance to 15000 -> 25%) returns 200 and appends snapshot
        updated_payload = {
            **valid_profile_payload,
            "outstanding_balance": 15000,
            "accounts": [{"label": "Primary Card", "limit": 60000, "balance": 15000}],
        }
        update_resp = client.post("/api/profile", json=updated_payload)
        assert update_resp.status_code == 200
        assert update_resp.get_json()["data"]["profile"]["id"] == profile_id
        assert update_resp.get_json()["data"]["metrics"]["utilisation_pct"] == 25.0
        assert update_resp.get_json()["data"]["metrics"]["utilisation_band"] == "Healthy"

        # Progress history contains chronological snapshots (initial + task update + re-analyze + profile update)
        prog_resp = client.get("/api/progress")
        assert prog_resp.status_code == 200
        snapshots = prog_resp.get_json()["data"]["snapshots"]
        assert len(snapshots) == 4
        assert snapshots[0]["utilisation_pct"] == 76.7
        assert snapshots[-1]["utilisation_pct"] == 25.0

    def test_analyze_inline_preview_does_not_mutate_db(self, client, valid_profile_payload):
        resp = client.post("/api/analyze", json=valid_profile_payload)
        assert resp.status_code == 200
        body = resp.get_json()["data"]
        assert body["preview"] is True
        assert body["metrics"]["utilisation_pct"] == 76.7
        assert client.get("/api/profile").status_code == 404

    def test_demo_profile_endpoint_is_labelled(self, client):
        resp = client.post("/api/profile/demo")
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["meta"]["is_demo"] is True
        assert body["data"]["profile"]["is_demo"] is True
        assert "Demo" in body["data"]["profile"]["display_name"]

        # Load another persona
        meera = client.post("/api/profile/demo", json={"persona": "meera"})
        assert meera.status_code == 201
        assert meera.get_json()["data"]["metrics"]["payment_risk_level"] == "Critical"

        # Invalid persona rejected
        bad = client.post("/api/profile/demo", json={"persona": "unknown_user"})
        assert bad.status_code == 400
        assert bad.get_json()["error"]["code"] == "VALIDATION_ERROR"

    def test_recommendations_filters(self, client):
        client.post("/api/profile/demo", json={"persona": "meera"})
        crit = client.get("/api/recommendations?priority=critical")
        assert crit.status_code == 200
        items = crit.get_json()["data"]["recommendations"]
        assert len(items) >= 2
        assert all(i["priority"] == "critical" for i in items)

        bad = client.get("/api/recommendations?priority=urgent")
        assert bad.status_code == 400
        assert "priority" in bad.get_json()["error"]["details"]


class TestValidationAndConstraints:
    @pytest.mark.parametrize(
        ("field", "bad_value"),
        [
            ("total_credit_limit", -500),
            ("outstanding_balance", -1),
            ("missed_payments_12m", -2),
            ("recent_enquiries_6m", -1),
            ("missed_payments_12m", 1.5),
            ("missed_payments_12m", True),
            ("total_credit_limit", "60000"),
            ("total_credit_limit", False),
            ("has_overdue_payment", "yes"),
            ("self_reported_score", 250),
            ("self_reported_score", 950),
            ("display_name", "   "),
        ],
    )
    def test_profile_validation_rejects_invalid_fields(
        self, client, valid_profile_payload, field, bad_value
    ):
        payload = {**valid_profile_payload, field: bad_value}
        resp = client.post("/api/profile", json=payload)
        assert resp.status_code == 400
        body = resp.get_json()
        assert body["success"] is False
        assert field in body["error"]["details"]

    def test_missing_required_fields_returns_400(self, client):
        resp = client.post("/api/profile", json={"display_name": "Only Name"})
        assert resp.status_code == 400
        details = resp.get_json()["error"]["details"]
        for req in (
            "total_credit_limit",
            "outstanding_balance",
            "missed_payments_12m",
            "has_overdue_payment",
            "recent_enquiries_6m",
            "has_unfamiliar_account",
        ):
            assert req in details

    @pytest.mark.parametrize(
        "sensitive_key",
        ["pan", "aadhaar", "card_number", "bank_account_number", "cvv", "ifsc"],
    )
    def test_sensitive_identifier_keys_rejected(self, client, valid_profile_payload, sensitive_key):
        payload = {**valid_profile_payload, sensitive_key: "SENSITIVE_TEST_VALUE"}
        resp = client.post("/api/profile", json=payload)
        assert resp.status_code == 400
        body = resp.get_json()
        assert body["error"]["code"] == "SENSITIVE_DATA_NOT_ALLOWED"
        assert sensitive_key in body["error"]["details"]

    def test_over_limit_payload_is_accepted_and_flagged(self, client, valid_profile_payload):
        payload = {
            **valid_profile_payload,
            "total_credit_limit": 50000,
            "outstanding_balance": 65000,
            "accounts": [{"label": "Primary Card", "limit": 50000, "balance": 65000}],
        }
        resp = client.post("/api/profile", json=payload)
        assert resp.status_code == 201
        metrics = resp.get_json()["data"]["metrics"]
        assert metrics["utilisation_pct"] == 130.0
        assert metrics["utilisation_band"] == "Over Limit"
        assert metrics["overall_risk_level"] == "Critical"

    def test_malformed_json_and_non_json_rejected(self, client):
        bad = client.post("/api/profile", data="{not json", content_type="application/json")
        assert bad.status_code == 400

        non_json = client.post("/api/profile", data="hello", content_type="text/plain")
        assert non_json.status_code == 400

    def test_sqlite_schema_constraints_and_foreign_keys(self, db_path, app):
        conn = connect_db(db_path)
        try:
            # Verify no sensitive columns exist in any table
            forbidden = {"pan", "aadhaar", "card_number", "cvv", "otp", "bank_account_number", "ifsc"}
            tables = [
                r["name"]
                for r in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
                ).fetchall()
            ]
            assert set(tables) == {
                "user_profiles",
                "credit_profiles",
                "credit_metrics",
                "recommendations",
                "improvement_tasks",
                "progress_history",
            }
            for tbl in tables:
                cols = {r["name"].lower() for r in conn.execute(f"PRAGMA table_info({tbl})").fetchall()}
                assert cols.isdisjoint(forbidden)

            # Foreign key violation must fail
            with pytest.raises(sqlite3.IntegrityError):
                conn.execute(
                    """
                    INSERT INTO credit_profiles (
                        user_id, total_credit_limit, outstanding_balance, created_at, updated_at
                    ) VALUES (99999, 10000, 1000, '2026-01-01T00:00:00+00:00', '2026-01-01T00:00:00+00:00')
                    """
                )

            # Negative CHECK constraint must fail
            conn.execute(
                "INSERT INTO user_profiles (display_name, is_demo, created_at, updated_at) "
                "VALUES ('FK Test', 0, '2026-01-01T00:00:00+00:00', '2026-01-01T00:00:00+00:00')"
            )
            uid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
            with pytest.raises(sqlite3.IntegrityError):
                conn.execute(
                    """
                    INSERT INTO credit_profiles (
                        user_id, total_credit_limit, outstanding_balance, created_at, updated_at
                    ) VALUES (?, -100, 0, '2026-01-01T00:00:00+00:00', '2026-01-01T00:00:00+00:00')
                    """,
                    (uid,),
                )

            # Score range CHECK constraint must fail
            with pytest.raises(sqlite3.IntegrityError):
                conn.execute(
                    """
                    INSERT INTO credit_profiles (
                        user_id, self_reported_score, total_credit_limit, outstanding_balance,
                        created_at, updated_at
                    ) VALUES (?, 950, 10000, 1000, '2026-01-01T00:00:00+00:00', '2026-01-01T00:00:00+00:00')
                    """,
                    (uid,),
                )

            # ON DELETE CASCADE removes child credit_profiles
            conn.execute(
                """
                INSERT INTO credit_profiles (
                    user_id, total_credit_limit, outstanding_balance, created_at, updated_at
                ) VALUES (?, 10000, 1000, '2026-01-01T00:00:00+00:00', '2026-01-01T00:00:00+00:00')
                """,
                (uid,),
            )
            conn.execute("DELETE FROM user_profiles WHERE id = ?", (uid,))
            remaining = conn.execute(
                "SELECT COUNT(*) FROM credit_profiles WHERE user_id = ?", (uid,)
            ).fetchone()[0]
            assert remaining == 0
        finally:
            conn.close()

