"""Unit tests for the pure Python credit calculator module."""

from __future__ import annotations

import pytest

from services.calculator import (
    assess_enquiry_risk,
    assess_payment_risk,
    calculate_per_account_utilisation,
    calculate_utilisation,
    compute_completeness_pct,
    compute_metrics,
    detect_data_issues,
)


class TestUtilisationCalculations:
    def test_aarav_high_utilisation_matches_docs(self):
        result = calculate_utilisation(46000, 60000)
        assert result["utilisation_pct"] == 76.7
        assert result["utilisation_band"] == "High Risk"
        assert result["utilisation_status"] == "HIGH_RISK"
        assert result["paydown_to_100_pct"] == 0.0
        assert result["paydown_to_30_pct"] == 28000.0
        assert result["paydown_to_10_pct"] == 40000.0

    def test_optimal_band_under_10_pct(self):
        result = calculate_utilisation(8000, 100000)
        assert result["utilisation_pct"] == 8.0
        assert result["utilisation_band"] == "Optimal"
        assert result["utilisation_status"] == "OPTIMAL"
        assert result["paydown_to_30_pct"] == 0.0
        assert result["paydown_to_10_pct"] == 0.0

    def test_healthy_band_boundaries(self):
        assert calculate_utilisation(10000, 100000)["utilisation_band"] == "Healthy"
        assert calculate_utilisation(30000, 100000)["utilisation_band"] == "Healthy"
        assert calculate_utilisation(30000, 100000)["paydown_to_30_pct"] == 0.0
        assert calculate_utilisation(30000, 100000)["paydown_to_10_pct"] == 20000.0

    def test_elevated_band_boundaries(self):
        result = calculate_utilisation(35000, 100000)
        assert result["utilisation_pct"] == 35.0
        assert result["utilisation_band"] == "Elevated"
        assert result["paydown_to_30_pct"] == 5000.0
        assert result["paydown_to_10_pct"] == 25000.0

        fifty = calculate_utilisation(50000, 100000)
        assert fifty["utilisation_band"] == "Elevated"

    def test_exactly_100_pct_is_high_risk_not_over_limit(self):
        result = calculate_utilisation(50000, 50000)
        assert result["utilisation_pct"] == 100.0
        assert result["utilisation_band"] == "High Risk"
        assert result["utilisation_status"] == "HIGH_RISK"
        assert result["paydown_to_100_pct"] == 0.0

    def test_over_limit_balance(self):
        result = calculate_utilisation(65000, 50000)
        assert result["utilisation_pct"] == 130.0
        assert result["utilisation_band"] == "Over Limit"
        assert result["utilisation_status"] == "OVER_LIMIT"
        assert result["paydown_to_100_pct"] == 15000.0
        assert result["paydown_to_30_pct"] == 50000.0
        assert result["paydown_to_10_pct"] == 60000.0

    def test_zero_balance_with_positive_limit(self):
        result = calculate_utilisation(0, 100000)
        assert result["utilisation_pct"] == 0.0
        assert result["utilisation_band"] == "Optimal"
        assert result["utilisation_status"] == "OPTIMAL"
        assert result["paydown_to_30_pct"] == 0.0
        assert result["paydown_to_10_pct"] == 0.0

    def test_zero_credit_limit_with_zero_balance(self):
        result = calculate_utilisation(0, 0)
        assert result["utilisation_pct"] is None
        assert result["utilisation_band"] == "No Revolving Limit"
        assert result["utilisation_status"] == "NO_REVOLVING_LIMIT"
        assert result["paydown_to_30_pct"] == 0.0
        assert result["paydown_to_10_pct"] == 0.0

    def test_zero_credit_limit_with_positive_balance(self):
        result = calculate_utilisation(12000, 0)
        assert result["utilisation_pct"] is None
        assert result["utilisation_band"] == "No Revolving Limit"
        assert result["utilisation_status"] == "NO_REVOLVING_LIMIT"

    @pytest.mark.parametrize(
        ("balance", "limit"),
        [
            (-100, 50000),
            (1000, -50000),
            (-1, -1),
            (float("nan"), 10000),
            (1000, float("inf")),
            (True, 10000),
            (1000, False),
        ],
    )
    def test_rejects_negative_or_invalid_values(self, balance, limit):
        with pytest.raises(ValueError):
            calculate_utilisation(balance, limit)

    def test_per_account_utilisation(self):
        rows = calculate_per_account_utilisation(
            [
                {"label": "Card A", "limit": 100000, "balance": 10000},
                {"label": "Card B", "limit": 50000, "balance": 45000},
                {"label": "Zero Card", "limit": 0, "balance": 0},
            ]
        )
        assert len(rows) == 3
        assert rows[0]["utilisation_pct"] == 10.0
        assert rows[1]["utilisation_pct"] == 90.0
        assert rows[1]["utilisation_band"] == "High Risk"
        assert rows[2]["utilisation_pct"] is None


class TestRiskAssessmentsAndDataIssues:
    def test_payment_risk_levels(self):
        assert assess_payment_risk(0, False) == "Low"
        assert assess_payment_risk(1, False) == "High"
        assert assess_payment_risk(2, False) == "Critical"
        assert assess_payment_risk(5, False) == "Critical"
        assert assess_payment_risk(0, True) == "Critical"

    def test_payment_risk_rejects_negative(self):
        with pytest.raises(ValueError):
            assess_payment_risk(-1, False)

    def test_enquiry_risk_levels(self):
        assert assess_enquiry_risk(0) == "Low"
        assert assess_enquiry_risk(2) == "Low"
        assert assess_enquiry_risk(3) == "Moderate"
        assert assess_enquiry_risk(4) == "Moderate"
        assert assess_enquiry_risk(5) == "High"
        assert assess_enquiry_risk(8) == "High"

    def test_enquiry_risk_rejects_negative(self):
        with pytest.raises(ValueError):
            assess_enquiry_risk(-2)

    def test_detects_missing_optional_fields(self):
        profile = {
            "total_credit_limit": 100000,
            "outstanding_balance": 20000,
            "missed_payments_12m": 0,
            "has_overdue_payment": False,
            "recent_enquiries_6m": 0,
            "has_unfamiliar_account": False,
            "self_reported_score": None,
            "accounts_count": None,
            "oldest_account_months": None,
            "uses_autopay": None,
            "accounts": [],
        }
        issues = detect_data_issues(profile)
        assert set(issues["missing_fields"]) == {
            "self_reported_score",
            "accounts_count",
            "oldest_account_months",
            "uses_autopay",
            "accounts",
        }
        assert compute_completeness_pct(profile) < 100

    def test_detects_balance_with_zero_limit_and_account_mismatches(self):
        profile = {
            "total_credit_limit": 100000,
            "outstanding_balance": 40000,
            "accounts_count": 3,
            "accounts": [
                {"label": "Card A", "limit": 50000, "balance": 10000},
                {"label": "Card B", "limit": 30000, "balance": 20000},
            ],
        }
        issues = detect_data_issues(profile)
        codes = {item["code"] for item in issues["inconsistencies"]}
        assert "ACCOUNT_LIMIT_MISMATCH" in codes
        assert "ACCOUNT_BALANCE_MISMATCH" in codes
        assert "ACCOUNT_COUNT_MISMATCH" in codes

        zero_limit_profile = {
            "total_credit_limit": 0,
            "outstanding_balance": 15000,
            "accounts_count": 0,
            "accounts": [],
        }
        z_codes = {item["code"] for item in detect_data_issues(zero_limit_profile)["inconsistencies"]}
        assert "BALANCE_WITH_ZERO_LIMIT" in z_codes
        assert "ZERO_ACCOUNTS_WITH_CREDIT" in z_codes

    def test_compute_metrics_aarav_complete_profile(self, valid_profile_payload):
        metrics = compute_metrics(valid_profile_payload)
        assert metrics["utilisation_pct"] == 76.7
        assert metrics["utilisation_band"] == "High Risk"
        assert metrics["paydown_to_30_pct"] == 28000.0
        assert metrics["paydown_to_10_pct"] == 40000.0
        assert metrics["payment_risk_level"] == "Low"
        assert metrics["enquiry_risk_level"] == "Low"
        assert metrics["overall_risk_level"] == "High"
        assert metrics["risk_flag_count"] == 1
        assert metrics["profile_completeness_pct"] == 100

