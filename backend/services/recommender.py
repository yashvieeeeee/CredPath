"""Deterministic, explainable credit recommendation engine (pure Python).

Ethical guardrails enforced:
- No fabricated score-increase predictions (e.g., never "+40 points").
- No proprietary CIBIL percentage weight claims (e.g., never "35% payment history").
- Never recommends taking an unnecessary loan to improve credit mix.
- Every recommendation cites the exact user value and transparent rule that triggered it.
"""

from __future__ import annotations

from typing import Any

from responses import EDUCATIONAL_DISCLAIMER

PRIORITY_ORDER: dict[str, int] = {
    "critical": 1,
    "high": 2,
    "medium": 3,
    "low": 4,
}

CATEGORY_ORDER: dict[str, int] = {
    "Accuracy & Security": 1,
    "Payment History": 2,
    "Credit Utilisation": 3,
    "Credit Enquiries": 4,
    "Data Quality": 5,
    "Credit Habits": 6,
    "Credit Hygiene": 7,
}

FIELD_LABELS: dict[str, str] = {
    "self_reported_score": "self-reported credit score",
    "accounts_count": "active accounts count",
    "oldest_account_months": "oldest account age",
    "accounts": "individual account breakdown",
    "uses_autopay": "auto-pay habit status",
}


def _fmt_inr(amount: float) -> str:
    return f"₹{amount:,.0f}"


def _build_rec(
    *,
    rule_code: str,
    title: str,
    category: str,
    priority: str,
    identified_issue: str,
    explanation: str,
    recommended_action: str,
    expected_benefit: str,
) -> dict[str, Any]:
    return {
        "rule_code": rule_code,
        "title": title,
        "category": category,
        "priority": priority,
        "identified_issue": identified_issue,
        "explanation": explanation,
        "recommended_action": recommended_action,
        "expected_benefit": expected_benefit,
        "disclaimer": EDUCATIONAL_DISCLAIMER,
    }


def generate_recommendations(
    profile: dict[str, Any],
    metrics: dict[str, Any],
) -> list[dict[str, Any]]:
    """Generate deterministic, prioritised recommendations with transparent explanations."""
    recs: list[dict[str, Any]] = []

    total_limit = float(profile.get("total_credit_limit", 0))
    total_balance = float(profile.get("outstanding_balance", 0))
    missed_payments = int(profile.get("missed_payments_12m", 0))
    has_overdue = bool(profile.get("has_overdue_payment", False))
    recent_enquiries = int(profile.get("recent_enquiries_6m", 0))
    oldest_account_months = profile.get("oldest_account_months")
    has_unfamiliar = bool(profile.get("has_unfamiliar_account", False))
    uses_autopay = profile.get("uses_autopay")

    util_pct = metrics.get("utilisation_pct")
    util_status = metrics.get("utilisation_status")
    paydown_100 = float(metrics.get("paydown_to_100_pct", 0.0))
    paydown_30 = float(metrics.get("paydown_to_30_pct", 0.0))
    paydown_10 = float(metrics.get("paydown_to_10_pct", 0.0))
    per_account = metrics.get("per_account_utilisation") or []
    missing_fields = metrics.get("missing_fields") or []
    inconsistencies = metrics.get("inconsistencies") or []

    # 1. Unfamiliar / potentially erroneous account (Critical)
    if has_unfamiliar:
        recs.append(
            _build_rec(
                rule_code="UNFAMILIAR_ACCOUNT",
                title="Verify and Dispute Unfamiliar Account",
                category="Accuracy & Security",
                priority="critical",
                identified_issue="You flagged an unfamiliar or unrecognised account on your profile.",
                explanation=(
                    "Unrecognised loans, cards, or outdated lender statuses can indicate reporting "
                    "errors or identity misuse. Rule triggered: unfamiliar_account == true."
                ),
                recommended_action=(
                    "Download your official Credit Information Report (CIR) from the relevant "
                    "RBI-licensed bureau, confirm the lender and account details, and raise a formal "
                    "dispute with both the lender and the credit bureau if it is inaccurate."
                ),
                expected_benefit=(
                    "Resolving inaccurate or unauthorised records ensures lenders evaluate you only "
                    "on credit obligations that genuinely belong to you."
                ),
            )
        )

    # 2. Currently overdue payment (Critical)
    if has_overdue:
        recs.append(
            _build_rec(
                rule_code="OVERDUE_PAYMENT",
                title="Clear Currently Overdue Payment Immediately",
                category="Payment History",
                priority="critical",
                identified_issue="One or more credit card bills or loan EMIs are currently overdue.",
                explanation=(
                    "Repayment discipline is consistently regarded as a primary driver of creditworthiness. "
                    "Active overdue balances continue to accrue late fees and adverse repayment remarks "
                    "until cleared. Rule triggered: has_overdue_payment == true."
                ),
                recommended_action=(
                    "Prioritise paying at least the overdue amount immediately, confirm the lender records "
                    "the status as current, and avoid new discretionary spending on revolving lines until caught up."
                ),
                expected_benefit=(
                    "Stopping active delinquency prevents further adverse reporting and restores a clean "
                    "baseline for rebuilding lender trust over subsequent billing cycles."
                ),
            )
        )

    # 3. Missed / late payments in last 12 months
    if missed_payments >= 2:
        recs.append(
            _build_rec(
                rule_code="MULTIPLE_MISSED_PAYMENTS",
                title="Stabilise Repayment Routine After Multiple Missed Payments",
                category="Payment History",
                priority="critical",
                identified_issue=f"You reported {missed_payments} missed or late payments in the last 12 months.",
                explanation=(
                    "Repeated missed or late payments signal elevated repayment risk to lenders and "
                    "take sustained on-time cycles to move past. Rule triggered: missed_payments_12m >= 2 "
                    f"(observed: {missed_payments})."
                ),
                recommended_action=(
                    "Enable auto-pay for at least the total due (or minimum due as a safety net while "
                    "paying in full manually), align payment reminders 5 days before every due date, and "
                    "focus on an uninterrupted streak of on-time payments."
                ),
                expected_benefit=(
                    "Building consecutive on-time payment cycles gradually demonstrates renewed repayment "
                    "reliability to lenders over time."
                ),
            )
        )
    elif missed_payments == 1:
        recs.append(
            _build_rec(
                rule_code="MISSED_PAYMENT",
                title="Prevent Future Late Payments After Recent Miss",
                category="Payment History",
                priority="high",
                identified_issue="You reported 1 missed or late payment in the last 12 months.",
                explanation=(
                    "Even a single delayed bill or EMI leaves a mark in repayment history. "
                    "Rule triggered: missed_payments_12m == 1."
                ),
                recommended_action=(
                    "Set up calendar reminders or auto-debit ahead of each statement due date, keep a "
                    "small buffer in the linked bank account, and confirm no remaining late fee is unpaid."
                ),
                expected_benefit=(
                    "Consistent on-time payments going forward keep an isolated miss from turning into "
                    "a recurring repayment pattern."
                ),
            )
        )

    # 4. Utilisation rules
    if util_status == "OVER_LIMIT":
        recs.append(
            _build_rec(
                rule_code="OVER_LIMIT_UTILISATION",
                title="Bring Balance Back Below Your Credit Limit Immediately",
                category="Credit Utilisation",
                priority="critical",
                identified_issue=(
                    f"Current utilisation is {util_pct}% ({_fmt_inr(total_balance)} of "
                    f"{_fmt_inr(total_limit)}), exceeding your limit by {_fmt_inr(paydown_100)}."
                ),
                explanation=(
                    "Using more than 100% of available revolving credit indicates severe credit stress "
                    "and can trigger over-limit charges. Rule triggered: outstanding_balance > total_credit_limit "
                    "(educational guideline: under 30%, ideally under 10%)."
                ),
                recommended_action=(
                    f"First pay at least {_fmt_inr(paydown_100)} to return inside your limit, then target "
                    f"reducing your balance by {_fmt_inr(paydown_30)} total to reach 30% utilisation "
                    f"(or {_fmt_inr(paydown_10)} to reach 10%)."
                ),
                expected_benefit=(
                    "Eliminating over-limit exposure reduces credit-stress signals and avoids compounding "
                    "fees and interest charges."
                ),
            )
        )
    elif util_status == "HIGH_RISK":
        recs.append(
            _build_rec(
                rule_code="HIGH_UTILISATION",
                title="Reduce Revolving Credit Utilisation",
                category="Credit Utilisation",
                priority="high",
                identified_issue=(
                    f"Current utilisation is {util_pct}% ({_fmt_inr(total_balance)} of "
                    f"{_fmt_inr(total_limit)})."
                ),
                explanation=(
                    "Using more than 50% of available revolving credit signals high reliance on credit lines. "
                    "Rule triggered: utilisation_pct > 50% (educational guideline: under 30%, ideally under 10%)."
                ),
                recommended_action=(
                    f"Pay down approximately {_fmt_inr(paydown_30)} before your next statement generation "
                    f"date to reach 30% utilisation (or {_fmt_inr(paydown_10)} to reach 10%)."
                ),
                expected_benefit=(
                    "Lower statement-date utilisation generally supports a stronger borrower risk profile "
                    "over subsequent reporting cycles."
                ),
            )
        )
    elif util_status == "ELEVATED":
        recs.append(
            _build_rec(
                rule_code="ELEVATED_UTILISATION",
                title="Lower Utilisation Below the 30% Guideline",
                category="Credit Utilisation",
                priority="medium",
                identified_issue=(
                    f"Current utilisation is {util_pct}% ({_fmt_inr(total_balance)} of "
                    f"{_fmt_inr(total_limit)})."
                ),
                explanation=(
                    "Utilisation between 30% and 50% is moderately elevated under common educational "
                    "guidelines. Rule triggered: 30% < utilisation_pct <= 50%."
                ),
                recommended_action=(
                    f"Consider paying down {_fmt_inr(paydown_30)} before your statement closes to bring "
                    f"utilisation to 30%, or {_fmt_inr(paydown_10)} to reach 10%."
                ),
                expected_benefit=(
                    "Maintaining lower revolving balances leaves headroom for unexpected expenses and "
                    "reflects disciplined credit usage."
                ),
            )
        )
    elif util_status == "NO_REVOLVING_LIMIT" and total_balance == 0:
        recs.append(
            _build_rec(
                rule_code="ZERO_REVOLVING_LIMIT",
                title="Review Revolving Credit Details",
                category="Data Quality",
                priority="low",
                identified_issue="Both total credit limit and outstanding balance are ₹0.",
                explanation=(
                    "Revolving utilisation cannot be calculated when there is no active credit limit "
                    "(division by zero avoided). Rule triggered: total_credit_limit == 0 and outstanding_balance == 0."
                ),
                recommended_action=(
                    "If you hold an active credit card or credit line, update your limit for tailored "
                    "utilisation guidance. If you have no revolving accounts, no action is needed — "
                    "avoid opening unnecessary credit solely to create activity."
                ),
                expected_benefit=(
                    "Keeping profile figures accurate ensures you receive relevant educational guidance "
                    "without triggering unnecessary credit applications."
                ),
            )
        )

    # 5. Per-account concentration risk (even when aggregate utilisation looks healthy)
    if util_status in {"OPTIMAL", "HEALTHY"} and per_account:
        over_limit_accs = [a for a in per_account if a["utilisation_status"] == "OVER_LIMIT"]
        high_accs = [a for a in per_account if a["utilisation_status"] == "HIGH_RISK"]
        if over_limit_accs or high_accs:
            flagged = over_limit_accs if over_limit_accs else high_accs
            acc_summary = ", ".join(
                f"{a['label']} ({a['utilisation_pct']}%)" for a in flagged
            )
            recs.append(
                _build_rec(
                    rule_code="ACCOUNT_LEVEL_HIGH_UTILISATION",
                    title="Rebalance High Utilisation on Individual Account",
                    category="Credit Utilisation",
                    priority="high" if over_limit_accs else "medium",
                    identified_issue=(
                        f"Overall utilisation looks healthy ({util_pct}%), but individual account "
                        f"utilisation is elevated on: {acc_summary}."
                    ),
                    explanation=(
                        "Lenders evaluate both aggregate and account-level revolving balances. "
                        "A single heavily used card can mask concentration risk behind an overall average. "
                        "Rule triggered: individual account utilisation > 50% while aggregate <= 30%."
                    ),
                    recommended_action=(
                        "Pay down the balance on the heavily used card before its statement date or "
                        "spread recurring spending more evenly across existing limits."
                    ),
                    expected_benefit=(
                        "Keeping each individual account well within its limit avoids single-card stress "
                        "signals while maintaining healthy overall usage."
                    ),
                )
            )

    # 6. Recent credit enquiries
    if recent_enquiries >= 5:
        recs.append(
            _build_rec(
                rule_code="EXCESSIVE_ENQUIRIES",
                title="Pause New Credit Applications Immediately",
                category="Credit Enquiries",
                priority="high",
                identified_issue=f"You reported {recent_enquiries} recent hard enquiries in the last 6 months.",
                explanation=(
                    "A high cluster of loan or credit card applications within a short window signals "
                    "credit hunger to lenders. Checking your own report is a soft enquiry and does not "
                    "count here. Rule triggered: recent_enquiries_6m >= 5 "
                    f"(observed: {recent_enquiries})."
                ),
                recommended_action=(
                    "Pause non-essential loan, card, and BNPL applications for roughly 6 months. "
                    "Focus on managing existing accounts cleanly before re-applying."
                ),
                expected_benefit=(
                    "Allowing recent hard enquiries to age reduces application-clustering signals "
                    "and can improve underwriting comfort when you genuinely need credit later."
                ),
            )
        )
    elif recent_enquiries >= 3:
        recs.append(
            _build_rec(
                rule_code="MODERATE_ENQUIRIES",
                title="Space Out Future Credit Applications",
                category="Credit Enquiries",
                priority="medium",
                identified_issue=f"You reported {recent_enquiries} recent hard enquiries in the last 6 months.",
                explanation=(
                    "Three or more applications within 6 months can start to signal elevated credit "
                    "seeking under educational pacing guidelines. Rule triggered: 3 <= recent_enquiries_6m <= 4 "
                    f"(observed: {recent_enquiries})."
                ),
                recommended_action=(
                    "Avoid submitting multiple applications back-to-back, especially after a rejection. "
                    "Review eligibility criteria carefully before applying again."
                ),
                expected_benefit=(
                    "Spacing out hard enquiries protects your profile from appearing credit-hungry "
                    "to future lenders."
                ),
            )
        )

    # 7. Data inconsistency checks
    inconsistency_codes = {item["code"] for item in inconsistencies}
    if "BALANCE_WITH_ZERO_LIMIT" in inconsistency_codes:
        recs.append(
            _build_rec(
                rule_code="BALANCE_WITH_ZERO_LIMIT",
                title="Correct Missing Credit Limit for Your Outstanding Balance",
                category="Data Quality",
                priority="high",
                identified_issue=(
                    f"You reported an outstanding balance of {_fmt_inr(total_balance)} with a "
                    "total credit limit of ₹0."
                ),
                explanation=(
                    "Credit utilisation cannot be calculated reliably when a balance exists without "
                    "a credit limit. Rule triggered: total_credit_limit == 0 and outstanding_balance > 0."
                ),
                recommended_action=(
                    "Enter the combined sanctioned limit of your revolving credit cards/lines in "
                    "your profile, or confirm if this balance belongs only to a term loan."
                ),
                expected_benefit=(
                    "Accurate limit figures unlock reliable utilisation tracking and rupee paydown targets."
                ),
            )
        )

    other_inconsistencies = [
        item for item in inconsistencies if item["code"] != "BALANCE_WITH_ZERO_LIMIT"
    ]
    if other_inconsistencies:
        details_text = " ".join(item["message"] for item in other_inconsistencies)
        recs.append(
            _build_rec(
                rule_code="INCONSISTENT_ACCOUNTS",
                title="Reconcile Inconsistent Account Totals",
                category="Data Quality",
                priority="medium",
                identified_issue=details_text,
                explanation=(
                    "When summary totals and individual account entries disagree, utilisation and "
                    "account-level diagnostics may be misleading. Rule triggered: aggregate vs. "
                    "accounts_json consistency check failed."
                ),
                recommended_action=(
                    "Update either your aggregate totals or individual account rows so limits, "
                    "balances, and account counts align."
                ),
                expected_benefit=(
                    "Consistent profile data ensures paydown calculations and account-level alerts "
                    "reflect your actual obligations."
                ),
            )
        )

    # 8. Auto-pay habit (avoid nagging when already handled)
    if uses_autopay is False:
        recs.append(
            _build_rec(
                rule_code="ENABLE_AUTOPAY",
                title="Set Up Auto-Pay or Payment Reminders",
                category="Credit Habits",
                priority="low",
                identified_issue="Auto-pay is currently marked as not enabled for your repayments.",
                explanation=(
                    "Manual bill tracking increases the risk of accidental late payments during busy "
                    "months. Rule triggered: uses_autopay == false."
                ),
                recommended_action=(
                    "Enable auto-debit for your full statement balance (or minimum due as a backup "
                    "if cash flow varies) and set a reminder 5 days before the due date."
                ),
                expected_benefit=(
                    "Automating repayment hygiene helps protect your on-time track record consistently."
                ),
            )
        )

    # 9. Incomplete optional profile information
    if missing_fields:
        readable_missing = ", ".join(FIELD_LABELS.get(f, f) for f in missing_fields)
        recs.append(
            _build_rec(
                rule_code="INCOMPLETE_PROFILE",
                title="Complete Optional Profile Details for Sharper Insights",
                category="Data Quality",
                priority="low",
                identified_issue=f"Optional details not provided: {readable_missing}.",
                explanation=(
                    "Your core analysis is complete, but adding optional context allows CredPath to "
                    "spot single-card concentration and provide credit-age hygiene guidance. "
                    f"Rule triggered: {len(missing_fields)} optional field(s) missing."
                ),
                recommended_action=(
                    "Update your profile whenever convenient with your oldest account age, individual "
                    "card limits/balances, and auto-pay preference (no PAN, Aadhaar, or card numbers needed)."
                ),
                expected_benefit=(
                    "Richer self-reported context sharpens action priorities without exposing sensitive IDs."
                ),
            )
        )

    # 10. Credit age hygiene (no unnecessary loan push)
    if oldest_account_months is not None and oldest_account_months >= 24:
        years = oldest_account_months // 12
        recs.append(
            _build_rec(
                rule_code="OLDEST_ACCOUNT_HYGIENE",
                title="Preserve Your Oldest Fee-Free Account Responsibly",
                category="Credit Hygiene",
                priority="low",
                identified_issue=f"Your oldest credit account is approximately {oldest_account_months} months ({years}+ years) old.",
                explanation=(
                    "Long-standing, well-managed accounts demonstrate stability over time and add to "
                    "your total available revolving limit. Rule triggered: oldest_account_months >= 24."
                ),
                recommended_action=(
                    "Avoid impulsively closing your oldest zero-fee credit card unless annual fees or "
                    "overspending risks outweigh the benefit. Do not take unnecessary loans merely to "
                    "change your credit mix."
                ),
                expected_benefit=(
                    "Retaining established, fee-free credit lines helps maintain credit history depth "
                    "and available limit cushion."
                ),
            )
        )

    # 11. Healthy profile positive reinforcement (when zero substantive risk flags exist)
    if int(metrics.get("risk_flag_count", 0)) == 0 and total_limit > 0:
        recs.append(
            _build_rec(
                rule_code="HEALTHY_PROFILE_MAINTENANCE",
                title="Maintain Your Strong Credit Habits",
                category="Credit Hygiene",
                priority="low",
                identified_issue=(
                    f"No major risk flags detected (utilisation: {util_pct}%, "
                    f"missed payments: {missed_payments}, recent enquiries: {recent_enquiries})."
                ),
                explanation=(
                    "Your self-reported profile shows healthy repayment discipline, controlled "
                    "revolving utilisation, and measured application pacing. "
                    "Rule triggered: risk_flag_count == 0."
                ),
                recommended_action=(
                    "Continue paying full statement balances on time and avoid unnecessary loan "
                    "applications taken solely to chase a different credit mix."
                ),
                expected_benefit=(
                    "Consistent habits sustain long-term borrowing flexibility ahead of major "
                    "financial goals."
                ),
            )
        )

    # 12. Always-useful RBI free annual report reminder
    recs.append(
        _build_rec(
            rule_code="ANNUAL_BUREAU_CHECK",
            title="Check Your Free Annual Credit Report",
            category="Credit Hygiene",
            priority="low",
            identified_issue="Periodic report checks help catch outdated lender statuses or unfamiliar entries early.",
            explanation=(
                "Under RBI directives, each of the four licensed credit bureaus (TransUnion CIBIL, "
                "Experian, Equifax, and CRIF High Mark) must provide one free full report per calendar "
                "year. Checking your own report is a soft enquiry and does not affect your score."
            ),
            recommended_action=(
                "Schedule a quick check of your free annual Credit Information Report across the "
                "bureaus and verify balances, closures, and personal details are accurate."
            ),
            expected_benefit=(
                "Early error detection helps keep your credit history accurate before applying for "
                "important loans or cards."
            ),
        )
    )

    # Deterministic sort and sequential ranking
    recs.sort(
        key=lambda r: (
            PRIORITY_ORDER.get(r["priority"], 99),
            CATEGORY_ORDER.get(r["category"], 99),
            r["rule_code"],
        )
    )
    for rank, rec in enumerate(recs, start=1):
        rec["priority_rank"] = rank

    return recs

