"""Pure Python credit utilisation, risk indicator, and data-quality calculator.

All thresholds used here are transparent educational guidelines, NOT official
TransUnion CIBIL or credit bureau scoring weights or cutoffs.
"""

from __future__ import annotations

import math
from typing import Any

EPSILON = 0.01

RISK_SEVERITY: dict[str, int] = {
    "Low": 1,
    "Moderate": 2,
    "High": 3,
    "Critical": 4,
}


def _assert_non_negative_finite(value: Any, name: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a valid number.")
    number = float(value)
    if math.isnan(number) or math.isinf(number):
        raise ValueError(f"{name} must be finite.")
    if number < 0:
        raise ValueError(f"{name} cannot be negative.")
    return number


def _assert_non_negative_int(value: Any, name: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"{name} must be an integer.")
    if value < 0:
        raise ValueError(f"{name} cannot be negative.")
    return value


def classify_utilisation(outstanding_balance: float, total_credit_limit: float) -> tuple[str, str]:
    """Return (utilisation_band, utilisation_status) using transparent educational bands."""
    if total_credit_limit == 0:
        return "No Revolving Limit", "NO_REVOLVING_LIMIT"

    raw_pct = (outstanding_balance / total_credit_limit) * 100.0
    if raw_pct > 100.0:
        return "Over Limit", "OVER_LIMIT"
    if raw_pct > 50.0:
        return "High Risk", "HIGH_RISK"
    if raw_pct > 30.0:
        return "Elevated", "ELEVATED"
    if raw_pct >= 10.0:
        return "Healthy", "HEALTHY"
    return "Optimal", "OPTIMAL"


def calculate_utilisation(
    outstanding_balance: float,
    total_credit_limit: float,
) -> dict[str, Any]:
    """Calculate credit utilisation %, educational band, and exact rupee paydown targets.

    Handles zero credit limit (returns ``utilisation_pct=None``), zero balance (``0.0``),
    and over-limit balances (``> 100.0``) cleanly without division-by-zero errors.
    """
    balance = _assert_non_negative_finite(outstanding_balance, "outstanding_balance")
    limit = _assert_non_negative_finite(total_credit_limit, "total_credit_limit")

    band, status = classify_utilisation(balance, limit)

    if limit == 0:
        return {
            "utilisation_pct": None,
            "utilisation_band": band,
            "utilisation_status": status,
            "paydown_to_100_pct": 0.0,
            "paydown_to_30_pct": 0.0,
            "paydown_to_10_pct": 0.0,
        }

    utilisation_pct = round((balance / limit) * 100.0, 1)
    paydown_to_100 = round(max(0.0, balance - limit), 2)
    paydown_to_30 = round(max(0.0, balance - (0.30 * limit)), 2)
    paydown_to_10 = round(max(0.0, balance - (0.10 * limit)), 2)

    return {
        "utilisation_pct": utilisation_pct,
        "utilisation_band": band,
        "utilisation_status": status,
        "paydown_to_100_pct": paydown_to_100,
        "paydown_to_30_pct": paydown_to_30,
        "paydown_to_10_pct": paydown_to_10,
    }


def calculate_per_account_utilisation(accounts: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    """Compute utilisation metrics for each optional account summary."""
    results: list[dict[str, Any]] = []
    if not accounts:
        return results

    for item in accounts:
        label = str(item.get("label", "Account")).strip() or "Account"
        limit = _assert_non_negative_finite(item.get("limit", 0), f"{label}.limit")
        balance = _assert_non_negative_finite(item.get("balance", 0), f"{label}.balance")
        metrics = calculate_utilisation(balance, limit)
        results.append(
            {
                "label": label,
                "limit": round(limit, 2),
                "balance": round(balance, 2),
                **metrics,
            }
        )
    return results


def assess_payment_risk(missed_payments_12m: int, has_overdue_payment: bool) -> str:
    """Classify repayment behaviour risk level (Low, High, or Critical)."""
    missed = _assert_non_negative_int(missed_payments_12m, "missed_payments_12m")
    if bool(has_overdue_payment) or missed >= 2:
        return "Critical"
    if missed == 1:
        return "High"
    return "Low"


def assess_enquiry_risk(recent_enquiries_6m: int) -> str:
    """Classify recent hard-enquiry risk level over 6 months (Low, Moderate, or High)."""
    enquiries = _assert_non_negative_int(recent_enquiries_6m, "recent_enquiries_6m")
    if enquiries >= 5:
        return "High"
    if enquiries >= 3:
        return "Moderate"
    return "Low"


def detect_data_issues(profile: dict[str, Any]) -> dict[str, Any]:
    """Identify incomplete optional fields and inconsistent credit information."""
    total_limit = _assert_non_negative_finite(profile.get("total_credit_limit", 0), "total_credit_limit")
    total_balance = _assert_non_negative_finite(
        profile.get("outstanding_balance", 0), "outstanding_balance"
    )
    accounts: list[dict[str, Any]] = list(profile.get("accounts") or [])
    accounts_count = profile.get("accounts_count")
    oldest_account_months = profile.get("oldest_account_months")
    self_reported_score = profile.get("self_reported_score")
    uses_autopay = profile.get("uses_autopay")

    missing_fields: list[str] = []
    if self_reported_score is None:
        missing_fields.append("self_reported_score")
    if accounts_count is None:
        missing_fields.append("accounts_count")
    if oldest_account_months is None:
        missing_fields.append("oldest_account_months")
    if not accounts and ((accounts_count is not None and accounts_count > 1) or total_limit > 0):
        missing_fields.append("accounts")
    if uses_autopay is None:
        missing_fields.append("uses_autopay")

    inconsistencies: list[dict[str, str]] = []

    if total_limit == 0 and total_balance > 0:
        inconsistencies.append(
            {
                "code": "BALANCE_WITH_ZERO_LIMIT",
                "message": (
                    f"Outstanding balance is ₹{total_balance:,.0f} while total credit limit is ₹0. "
                    "Revolving utilisation cannot be computed until the true credit limit is entered."
                ),
            }
        )

    if accounts_count == 0 and (total_limit > 0 or total_balance > 0):
        inconsistencies.append(
            {
                "code": "ZERO_ACCOUNTS_WITH_CREDIT",
                "message": (
                    "Active credit accounts count is 0, yet a non-zero credit limit or balance "
                    "was reported."
                ),
            }
        )

    if accounts:
        sum_limit = round(sum(float(a["limit"]) for a in accounts), 2)
        sum_balance = round(sum(float(a["balance"]) for a in accounts), 2)

        if abs(sum_limit - total_limit) > EPSILON:
            inconsistencies.append(
                {
                    "code": "ACCOUNT_LIMIT_MISMATCH",
                    "message": (
                        f"Sum of individual account limits (₹{sum_limit:,.0f}) does not match "
                        f"total credit limit (₹{total_limit:,.0f})."
                    ),
                }
            )

        if abs(sum_balance - total_balance) > EPSILON:
            inconsistencies.append(
                {
                    "code": "ACCOUNT_BALANCE_MISMATCH",
                    "message": (
                        f"Sum of individual account balances (₹{sum_balance:,.0f}) does not match "
                        f"total outstanding balance (₹{total_balance:,.0f})."
                    ),
                }
            )

        if accounts_count is not None and accounts_count != len(accounts):
            inconsistencies.append(
                {
                    "code": "ACCOUNT_COUNT_MISMATCH",
                    "message": (
                        f"Reported accounts count ({accounts_count}) does not match the "
                        f"number of account entries provided ({len(accounts)})."
                    ),
                }
            )

        for acc in accounts:
            if float(acc["limit"]) == 0 and float(acc["balance"]) > 0:
                inconsistencies.append(
                    {
                        "code": "ACCOUNT_BALANCE_WITH_ZERO_LIMIT",
                        "message": (
                            f"Account '{acc['label']}' has a balance of ₹{float(acc['balance']):,.0f} "
                            "with a ₹0 limit."
                        ),
                    }
                )

    return {
        "missing_fields": missing_fields,
        "inconsistencies": inconsistencies,
    }


def compute_completeness_pct(profile: dict[str, Any]) -> int:
    """Compute profile completeness percentage across core and optional planning fields."""
    checks = [
        profile.get("total_credit_limit") is not None,
        profile.get("outstanding_balance") is not None,
        profile.get("missed_payments_12m") is not None,
        profile.get("has_overdue_payment") is not None,
        profile.get("recent_enquiries_6m") is not None,
        profile.get("has_unfamiliar_account") is not None,
        profile.get("self_reported_score") is not None,
        profile.get("accounts_count") is not None,
        profile.get("oldest_account_months") is not None,
        profile.get("uses_autopay") is not None,
        bool(profile.get("accounts")),
    ]
    filled = sum(1 for present in checks if present)
    return int(round((filled / len(checks)) * 100))


def compute_overall_risk_level(
    *,
    utilisation_status: str,
    payment_risk_level: str,
    enquiry_risk_level: str,
    has_unfamiliar_account: bool,
    has_balance_with_zero_limit: bool,
) -> str:
    """Determine overall profile risk level deterministically from individual factors."""
    if (
        payment_risk_level == "Critical"
        or utilisation_status == "OVER_LIMIT"
        or bool(has_unfamiliar_account)
    ):
        return "Critical"
    if (
        payment_risk_level == "High"
        or utilisation_status == "HIGH_RISK"
        or enquiry_risk_level == "High"
        or bool(has_balance_with_zero_limit)
    ):
        return "High"
    if utilisation_status == "ELEVATED" or enquiry_risk_level == "Moderate":
        return "Moderate"
    return "Low"


def compute_metrics(profile: dict[str, Any]) -> dict[str, Any]:
    """Compute the full set of credit health metrics for a validated profile dict."""
    total_limit = _assert_non_negative_finite(profile.get("total_credit_limit", 0), "total_credit_limit")
    total_balance = _assert_non_negative_finite(
        profile.get("outstanding_balance", 0), "outstanding_balance"
    )
    missed_payments = _assert_non_negative_int(
        profile.get("missed_payments_12m", 0), "missed_payments_12m"
    )
    has_overdue = bool(profile.get("has_overdue_payment", False))
    recent_enquiries = _assert_non_negative_int(
        profile.get("recent_enquiries_6m", 0), "recent_enquiries_6m"
    )
    has_unfamiliar = bool(profile.get("has_unfamiliar_account", False))

    util = calculate_utilisation(total_balance, total_limit)
    per_account = calculate_per_account_utilisation(profile.get("accounts"))
    payment_risk = assess_payment_risk(missed_payments, has_overdue)
    enquiry_risk = assess_enquiry_risk(recent_enquiries)
    data_issues = detect_data_issues(profile)
    completeness_pct = compute_completeness_pct(profile)

    inconsistency_codes = {item["code"] for item in data_issues["inconsistencies"]}
    has_balance_with_zero_limit = "BALANCE_WITH_ZERO_LIMIT" in inconsistency_codes

    overall_risk = compute_overall_risk_level(
        utilisation_status=util["utilisation_status"],
        payment_risk_level=payment_risk,
        enquiry_risk_level=enquiry_risk,
        has_unfamiliar_account=has_unfamiliar,
        has_balance_with_zero_limit=has_balance_with_zero_limit,
    )

    risk_flag_count = 0
    if has_unfamiliar:
        risk_flag_count += 1
    if has_overdue:
        risk_flag_count += 1
    if missed_payments > 0:
        risk_flag_count += 1
    if util["utilisation_status"] in {"ELEVATED", "HIGH_RISK", "OVER_LIMIT"}:
        risk_flag_count += 1
    if enquiry_risk in {"Moderate", "High"}:
        risk_flag_count += 1
    if has_balance_with_zero_limit:
        risk_flag_count += 1

    return {
        "utilisation_pct": util["utilisation_pct"],
        "utilisation_band": util["utilisation_band"],
        "utilisation_status": util["utilisation_status"],
        "paydown_to_100_pct": util["paydown_to_100_pct"],
        "paydown_to_30_pct": util["paydown_to_30_pct"],
        "paydown_to_10_pct": util["paydown_to_10_pct"],
        "payment_risk_level": payment_risk,
        "enquiry_risk_level": enquiry_risk,
        "overall_risk_level": overall_risk,
        "risk_flag_count": risk_flag_count,
        "profile_completeness_pct": completeness_pct,
        "per_account_utilisation": per_account,
        "missing_fields": data_issues["missing_fields"],
        "inconsistencies": data_issues["inconsistencies"],
    }

