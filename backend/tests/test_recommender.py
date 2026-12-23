"""Unit tests for the deterministic, explainable credit recommendation engine."""

from __future__ import annotations

import re

from services.calculator import compute_metrics
from services.recommender import PRIORITY_ORDER, generate_recommendations


def _make_profile(**overrides) -> dict:
    base = {
        "display_name": "Test User",
        "profile_label": "Primary",
        "self_reported_score": 740,
        "total_credit_limit": 200000.0,
        "outstanding_balance": 30000.0,
        "accounts_count": 1,
        "missed_payments_12m": 0,
        "has_overdue_payment": False,
        "recent_enquiries_6m": 0,
        "oldest_account_months": 36,
        "has_unfamiliar_account": False,
        "uses_autopay": True,
        "accounts": [{"label": "Main Card", "limit": 200000.0, "balance": 30000.0}],
    }
    base.update(overrides)
    return base


class TestRecommendationScenarios:
    def test_multiple_missed_payments_and_overdue_are_critical_and_top_priority(self):
        profile = _make_profile(
            missed_payments_12m=3,
            has_overdue_payment=True,
            recent_enquiries_6m=4,
            outstanding_balance=120000.0,
            accounts=[{"label": "Main Card", "limit": 200000.0, "balance": 120000.0}],
        )
        metrics = compute_metrics(profile)
        recs = generate_recommendations(profile, metrics)
        codes = [r["rule_code"] for r in recs]

        assert "OVERDUE_PAYMENT" in codes
        assert "MULTIPLE_MISSED_PAYMENTS" in codes
        assert "HIGH_UTILISATION" in codes
        assert "MODERATE_ENQUIRIES" in codes

        # Verify strict descending severity order
        orders = [PRIORITY_ORDER[r["priority"]] for r in recs]
        assert orders == sorted(orders)
        assert recs[0]["priority"] == "critical"
        assert recs[1]["priority"] == "critical"
        assert metrics["overall_risk_level"] == "Critical"

        # Explanations cite exact user values
        multi = next(r for r in recs if r["rule_code"] == "MULTIPLE_MISSED_PAYMENTS")
        assert "3" in multi["identified_issue"]
        assert "missed_payments_12m >= 2" in multi["explanation"]

    def test_over_limit_balance_emits_critical_recommendation(self):
        profile = _make_profile(
            total_credit_limit=50000.0,
            outstanding_balance=65000.0,
            accounts=[{"label": "Main Card", "limit": 50000.0, "balance": 65000.0}],
        )
        metrics = compute_metrics(profile)
        recs = generate_recommendations(profile, metrics)
        over = next(r for r in recs if r["rule_code"] == "OVER_LIMIT_UTILISATION")

        assert over["priority"] == "critical"
        assert "130.0%" in over["identified_issue"]
        assert "₹15,000" in over["recommended_action"]
        assert metrics["overall_risk_level"] == "Critical"

    def test_excessive_and_moderate_recent_enquiries(self):
        moderate = _make_profile(recent_enquiries_6m=3)
        m_recs = generate_recommendations(moderate, compute_metrics(moderate))
        assert any(r["rule_code"] == "MODERATE_ENQUIRIES" and r["priority"] == "medium" for r in m_recs)

        high = _make_profile(recent_enquiries_6m=6)
        h_recs = generate_recommendations(high, compute_metrics(high))
        exc = next(r for r in h_recs if r["rule_code"] == "EXCESSIVE_ENQUIRIES")
        assert exc["priority"] == "high"
        assert "6" in exc["identified_issue"]

    def test_zero_credit_limit_with_zero_balance(self):
        profile = _make_profile(
            total_credit_limit=0.0,
            outstanding_balance=0.0,
            accounts_count=0,
            accounts=[],
        )
        metrics = compute_metrics(profile)
        recs = generate_recommendations(profile, metrics)
        assert metrics["utilisation_pct"] is None
        assert any(r["rule_code"] == "ZERO_REVOLVING_LIMIT" for r in recs)

    def test_balance_with_zero_limit_flags_high_priority_data_issue(self):
        profile = _make_profile(
            total_credit_limit=0.0,
            outstanding_balance=18000.0,
            accounts_count=0,
            accounts=[],
        )
        metrics = compute_metrics(profile)
        recs = generate_recommendations(profile, metrics)
        issue = next(r for r in recs if r["rule_code"] == "BALANCE_WITH_ZERO_LIMIT")
        assert issue["priority"] == "high"
        assert metrics["overall_risk_level"] == "High"

    def test_missing_information_and_inconsistent_accounts(self):
        profile = _make_profile(
            self_reported_score=None,
            oldest_account_months=None,
            uses_autopay=None,
            accounts_count=2,
            total_credit_limit=100000.0,
            outstanding_balance=20000.0,
            accounts=[{"label": "Card A", "limit": 60000.0, "balance": 10000.0}],
        )
        metrics = compute_metrics(profile)
        recs = generate_recommendations(profile, metrics)
        codes = {r["rule_code"] for r in recs}

        assert "INCONSISTENT_ACCOUNTS" in codes
        assert "INCOMPLETE_PROFILE" in codes

    def test_account_level_concentration_caught_even_when_aggregate_healthy(self):
        profile = _make_profile(
            total_credit_limit=300000.0,
            outstanding_balance=60000.0,  # 20% overall
            accounts_count=2,
            accounts=[
                {"label": "High Limit Card", "limit": 240000.0, "balance": 10000.0},
                {"label": "Small Card", "limit": 60000.0, "balance": 50000.0},  # 83.3%
            ],
        )
        metrics = compute_metrics(profile)
        recs = generate_recommendations(profile, metrics)
        assert metrics["utilisation_band"] == "Healthy"
        assert any(r["rule_code"] == "ACCOUNT_LEVEL_HIGH_UTILISATION" for r in recs)

    def test_unfamiliar_account_ranks_critical(self):
        profile = _make_profile(has_unfamiliar_account=True)
        metrics = compute_metrics(profile)
        recs = generate_recommendations(profile, metrics)
        assert recs[0]["rule_code"] == "UNFAMILIAR_ACCOUNT"
        assert recs[0]["priority"] == "critical"

    def test_healthy_profile_gets_positive_reinforcement(self):
        profile = _make_profile()
        metrics = compute_metrics(profile)
        recs = generate_recommendations(profile, metrics)
        codes = {r["rule_code"] for r in recs}

        assert metrics["overall_risk_level"] == "Low"
        assert metrics["risk_flag_count"] == 0
        assert "HEALTHY_PROFILE_MAINTENANCE" in codes
        assert "ANNUAL_BUREAU_CHECK" in codes
        assert all(r["priority"] == "low" for r in recs)

    def test_determinism_and_sequential_ranks(self):
        profile = _make_profile(
            missed_payments_12m=1,
            recent_enquiries_6m=5,
            outstanding_balance=140000.0,
            has_unfamiliar_account=True,
            uses_autopay=False,
        )
        metrics = compute_metrics(profile)
        first = generate_recommendations(profile, metrics)
        second = generate_recommendations(profile, metrics)

        assert first == second
        assert [r["priority_rank"] for r in first] == list(range(1, len(first) + 1))

    def test_ethical_guardrails_no_fake_scores_or_cibil_weights(self):
        profile = _make_profile(
            missed_payments_12m=2,
            has_overdue_payment=True,
            outstanding_balance=180000.0,
            recent_enquiries_6m=6,
            has_unfamiliar_account=True,
            uses_autopay=False,
            oldest_account_months=40,
            self_reported_score=None,
        )
        recs = generate_recommendations(profile, compute_metrics(profile))
        combined = " ".join(
            f"{r['title']} {r['identified_issue']} {r['explanation']} "
            f"{r['recommended_action']} {r['expected_benefit']}"
            for r in recs
        ).lower()

        # No fabricated score-point promises
        assert re.search(r"\+\s*\d+\s*points?", combined) is None
        assert "boost your score by" not in combined
        assert "increase your score by" not in combined
        assert "guaranteed" not in combined

        # No proprietary US FICO weights presented as CIBIL formulas
        assert "35%" not in combined
        assert "15% credit" not in combined
        assert "10% credit mix" not in combined

        # Never advises taking an unnecessary loan for credit mix
        assert "take a personal loan to" not in combined

