"""Clearly labelled sample/demo profiles matching docs/01-product-research.md and docs/03-architecture.md."""

from __future__ import annotations

from typing import Any

DEMO_PROFILES: dict[str, dict[str, Any]] = {
    "aarav": {
        "display_name": "Aarav (Demo)",
        "profile_label": "Demo Profile — High Utilisation",
        "self_reported_score": 688,
        "total_credit_limit": 60000.0,
        "outstanding_balance": 46000.0,
        "accounts_count": 1,
        "missed_payments_12m": 0,
        "has_overdue_payment": False,
        "recent_enquiries_6m": 2,
        "oldest_account_months": 14,
        "has_unfamiliar_account": False,
        "uses_autopay": False,
        "accounts": [
            {"label": "Primary Card", "limit": 60000.0, "balance": 46000.0},
        ],
        "notes": "Sample demo profile illustrating elevated revolving credit utilisation.",
    },
    "meera": {
        "display_name": "Meera (Demo)",
        "profile_label": "Demo Profile — Recovery Stage",
        "self_reported_score": 612,
        "total_credit_limit": 120000.0,
        "outstanding_balance": 78000.0,
        "accounts_count": 2,
        "missed_payments_12m": 2,
        "has_overdue_payment": True,
        "recent_enquiries_6m": 4,
        "oldest_account_months": 30,
        "has_unfamiliar_account": False,
        "uses_autopay": False,
        "accounts": [
            {"label": "Everyday Rewards Card", "limit": 80000.0, "balance": 58000.0},
            {"label": "Travel Card", "limit": 40000.0, "balance": 20000.0},
        ],
        "notes": "Sample demo profile illustrating recovery from missed payments and multiple enquiries.",
    },
    "rohan": {
        "display_name": "Rohan (Demo)",
        "profile_label": "Demo Profile — Healthy Maintenance",
        "self_reported_score": 782,
        "total_credit_limit": 300000.0,
        "outstanding_balance": 54000.0,
        "accounts_count": 2,
        "missed_payments_12m": 0,
        "has_overdue_payment": False,
        "recent_enquiries_6m": 1,
        "oldest_account_months": 36,
        "has_unfamiliar_account": False,
        "uses_autopay": True,
        "accounts": [
            {"label": "Oldest Fee-Free Card", "limit": 180000.0, "balance": 24000.0},
            {"label": "Cashback Card", "limit": 120000.0, "balance": 30000.0},
        ],
        "notes": "Sample demo profile illustrating healthy credit habits.",
    },
}


def get_demo_profile(persona: str | None = None) -> dict[str, Any]:
    """Return a deep-copied sample profile payload for the requested persona."""
    key = (persona or "aarav").strip().lower()
    if key not in DEMO_PROFILES:
        key = "aarav"
    source = DEMO_PROFILES[key]
    return {
        **source,
        "accounts": [dict(acc) for acc in source["accounts"]],
    }

