"""Strict input validation, type coercion, and privacy guardrails."""

from __future__ import annotations

import math
from typing import Any

# Sensitive identifier keys explicitly rejected to enforce privacy by design.
FORBIDDEN_SENSITIVE_KEYS: frozenset[str] = frozenset(
    {
        "pan",
        "pan_number",
        "aadhaar",
        "aadhar",
        "aadhaar_number",
        "aadhar_number",
        "card_number",
        "credit_card_number",
        "debit_card_number",
        "cvv",
        "cvc",
        "otp",
        "pin",
        "password",
        "bank_account",
        "bank_account_number",
        "account_number",
        "ifsc",
        "ifsc_code",
        "email",
        "phone",
        "mobile",
    }
)

VALID_TASK_STATUSES: frozenset[str] = frozenset({"pending", "in_progress", "completed"})
VALID_PRIORITIES: frozenset[str] = frozenset({"critical", "high", "medium", "low"})

MAX_MONETARY_AMOUNT = 1_000_000_000.0  # ₹100 crore realistic safety cap
MAX_ACCOUNTS = 50
MAX_COUNT = 500
MAX_MONTHS = 1200


class ValidationError(Exception):
    """Raised when incoming request data fails validation."""

    def __init__(
        self,
        message: str,
        details: dict[str, str] | None = None,
        code: str = "VALIDATION_ERROR",
    ) -> None:
        super().__init__(message)
        self.message = message
        self.details = details or {}
        self.code = code


def _check_sensitive_keys(payload: dict[str, Any], errors: dict[str, str], prefix: str = "") -> None:
    for key in payload:
        normalised = str(key).strip().lower()
        if normalised in FORBIDDEN_SENSITIVE_KEYS:
            field_name = f"{prefix}{key}"
            errors[field_name] = (
                "Sensitive personal or banking identifiers are not accepted by CredPath."
            )


def _validate_non_negative_number(
    value: Any,
    field: str,
    errors: dict[str, str],
    *,
    required: bool = True,
    max_value: float = MAX_MONETARY_AMOUNT,
) -> float | None:
    if value is None or (isinstance(value, str) and value.strip() == ""):
        if required:
            errors[field] = "This field is required."
        return None

    if isinstance(value, bool):
        errors[field] = "Must be a valid number, not a boolean."
        return None

    if not isinstance(value, (int, float)):
        errors[field] = "Must be a valid number."
        return None

    number = float(value)
    if math.isnan(number) or math.isinf(number):
        errors[field] = "Must be a finite number."
        return None

    if number < 0:
        errors[field] = "Must be zero or greater (negative values are not allowed)."
        return None

    if number > max_value:
        errors[field] = f"Must not exceed {max_value:,.0f}."
        return None

    return round(number, 2)


def _validate_non_negative_int(
    value: Any,
    field: str,
    errors: dict[str, str],
    *,
    required: bool = True,
    min_value: int = 0,
    max_value: int = MAX_COUNT,
) -> int | None:
    if value is None or (isinstance(value, str) and value.strip() == ""):
        if required:
            errors[field] = "This field is required."
        return None

    if isinstance(value, bool):
        errors[field] = "Must be a whole number, not a boolean."
        return None

    if isinstance(value, float):
        if math.isnan(value) or math.isinf(value) or not value.is_integer():
            errors[field] = "Must be a whole number."
            return None
        value = int(value)

    if not isinstance(value, int):
        errors[field] = "Must be a whole number."
        return None

    if value < min_value:
        if min_value == 0:
            errors[field] = "Must be zero or greater (negative values are not allowed)."
        else:
            errors[field] = f"Must be at least {min_value}."
        return None

    if value > max_value:
        errors[field] = f"Must not exceed {max_value}."
        return None

    return value


def _validate_bool(
    value: Any,
    field: str,
    errors: dict[str, str],
    *,
    required: bool = True,
    default: bool | None = None,
) -> bool | None:
    if value is None:
        if required:
            errors[field] = "Must be true or false."
            return None
        return default

    if not isinstance(value, bool):
        errors[field] = "Must be a boolean (true or false)."
        return None

    return value


def _validate_text(
    value: Any,
    field: str,
    errors: dict[str, str],
    *,
    required: bool = False,
    max_length: int = 100,
    default: str | None = None,
) -> str | None:
    if value is None:
        if required:
            errors[field] = "This field is required."
            return None
        return default

    if not isinstance(value, str):
        errors[field] = "Must be text."
        return None

    cleaned = value.strip()
    if not cleaned:
        if required:
            errors[field] = "This field cannot be blank."
            return None
        return default

    if len(cleaned) > max_length:
        errors[field] = f"Must be {max_length} characters or fewer."
        return None

    return cleaned


def _validate_accounts(
    raw_accounts: Any,
    errors: dict[str, str],
) -> list[dict[str, Any]]:
    if raw_accounts is None:
        return []

    if not isinstance(raw_accounts, list):
        errors["accounts"] = "Must be a list of account summaries."
        return []

    if len(raw_accounts) > MAX_ACCOUNTS:
        errors["accounts"] = f"At most {MAX_ACCOUNTS} accounts are supported."
        return []

    cleaned_accounts: list[dict[str, Any]] = []
    for index, item in enumerate(raw_accounts):
        prefix = f"accounts[{index}]"
        if not isinstance(item, dict):
            errors[prefix] = "Each account entry must be an object."
            continue

        _check_sensitive_keys(item, errors, prefix=f"{prefix}.")

        label = _validate_text(
            item.get("label"),
            f"{prefix}.label",
            errors,
            required=True,
            max_length=50,
        )
        limit = _validate_non_negative_number(
            item.get("limit"),
            f"{prefix}.limit",
            errors,
            required=True,
        )
        balance = _validate_non_negative_number(
            item.get("balance"),
            f"{prefix}.balance",
            errors,
            required=True,
        )

        if label is not None and limit is not None and balance is not None:
            cleaned_accounts.append(
                {
                    "label": label,
                    "limit": limit,
                    "balance": balance,
                }
            )

    return cleaned_accounts


def validate_profile_payload(payload: Any) -> dict[str, Any]:
    """Validate and normalise a credit profile payload using an explicit allowlist.

    Raises ValidationError with field-level details on any invalid input or forbidden
    sensitive identifier keys. Benign unknown keys are ignored to prevent mass assignment.
    """
    if not isinstance(payload, dict):
        raise ValidationError("Request body must be a JSON object.")

    errors: dict[str, str] = {}
    _check_sensitive_keys(payload, errors)

    display_name = _validate_text(
        payload.get("display_name"),
        "display_name",
        errors,
        required=True,
        max_length=80,
    )
    profile_label = _validate_text(
        payload.get("profile_label"),
        "profile_label",
        errors,
        required=False,
        max_length=100,
        default="Primary Credit Profile",
    )

    self_reported_score = _validate_non_negative_int(
        payload.get("self_reported_score"),
        "self_reported_score",
        errors,
        required=False,
        min_value=300,
        max_value=900,
    )

    total_credit_limit = _validate_non_negative_number(
        payload.get("total_credit_limit"),
        "total_credit_limit",
        errors,
        required=True,
    )
    outstanding_balance = _validate_non_negative_number(
        payload.get("outstanding_balance"),
        "outstanding_balance",
        errors,
        required=True,
    )

    accounts = _validate_accounts(payload.get("accounts"), errors)

    accounts_count_raw = payload.get("accounts_count")
    if accounts_count_raw is None and accounts:
        accounts_count: int | None = len(accounts)
    else:
        accounts_count = _validate_non_negative_int(
            accounts_count_raw,
            "accounts_count",
            errors,
            required=False,
            min_value=0,
            max_value=MAX_ACCOUNTS,
        )

    missed_payments_12m = _validate_non_negative_int(
        payload.get("missed_payments_12m"),
        "missed_payments_12m",
        errors,
        required=True,
        min_value=0,
        max_value=MAX_COUNT,
    )
    has_overdue_payment = _validate_bool(
        payload.get("has_overdue_payment"),
        "has_overdue_payment",
        errors,
        required=True,
    )
    recent_enquiries_6m = _validate_non_negative_int(
        payload.get("recent_enquiries_6m"),
        "recent_enquiries_6m",
        errors,
        required=True,
        min_value=0,
        max_value=MAX_COUNT,
    )
    oldest_account_months = _validate_non_negative_int(
        payload.get("oldest_account_months"),
        "oldest_account_months",
        errors,
        required=False,
        min_value=0,
        max_value=MAX_MONTHS,
    )
    has_unfamiliar_account = _validate_bool(
        payload.get("has_unfamiliar_account"),
        "has_unfamiliar_account",
        errors,
        required=True,
    )
    uses_autopay = _validate_bool(
        payload.get("uses_autopay"),
        "uses_autopay",
        errors,
        required=False,
        default=None,
    )
    notes = _validate_text(
        payload.get("notes"),
        "notes",
        errors,
        required=False,
        max_length=500,
        default=None,
    )

    if errors:
        # Distinguish explicit sensitive data rejections cleanly
        has_sensitive = any(
            str(k).split(".")[-1].strip().lower() in FORBIDDEN_SENSITIVE_KEYS for k in errors
        )
        raise ValidationError(
            (
                "Sensitive personal or banking identifiers are not accepted. "
                "Please remove them and retry."
                if has_sensitive
                else "Please correct the invalid credit profile fields."
            ),
            details=errors,
            code="SENSITIVE_DATA_NOT_ALLOWED" if has_sensitive else "VALIDATION_ERROR",
        )

    return {
        "display_name": display_name,
        "profile_label": profile_label or "Primary Credit Profile",
        "self_reported_score": self_reported_score,
        "total_credit_limit": total_credit_limit,
        "outstanding_balance": outstanding_balance,
        "accounts_count": accounts_count,
        "missed_payments_12m": missed_payments_12m,
        "has_overdue_payment": has_overdue_payment,
        "recent_enquiries_6m": recent_enquiries_6m,
        "oldest_account_months": oldest_account_months,
        "has_unfamiliar_account": has_unfamiliar_account,
        "uses_autopay": uses_autopay,
        "accounts": accounts,
        "notes": notes,
    }


def validate_action_update_payload(payload: Any) -> dict[str, Any]:
    """Validate PATCH /api/actions/<id> payload."""
    if not isinstance(payload, dict):
        raise ValidationError("Request body must be a JSON object.")

    errors: dict[str, str] = {}
    _check_sensitive_keys(payload, errors)

    status = payload.get("status")
    if status is not None:
        if not isinstance(status, str) or status.strip().lower() not in VALID_TASK_STATUSES:
            errors["status"] = "Must be one of: pending, in_progress, completed."
            cleaned_status = None
        else:
            cleaned_status = status.strip().lower()
    else:
        cleaned_status = None

    has_user_note = "user_note" in payload
    user_note = None
    if has_user_note:
        user_note = _validate_text(
            payload.get("user_note"),
            "user_note",
            errors,
            required=False,
            max_length=500,
            default=None,
        )

    if cleaned_status is None and not has_user_note and not errors:
        errors["payload"] = "Provide at least 'status' or 'user_note' to update."

    if errors:
        has_sensitive = any(k.strip().lower() in FORBIDDEN_SENSITIVE_KEYS for k in errors)
        raise ValidationError(
            "Invalid task update request.",
            details=errors,
            code="SENSITIVE_DATA_NOT_ALLOWED" if has_sensitive else "VALIDATION_ERROR",
        )

    result: dict[str, Any] = {}
    if cleaned_status is not None:
        result["status"] = cleaned_status
    if has_user_note:
        result["user_note"] = user_note
    return result


def validate_recommendation_filters(
    priority: str | None,
    status: str | None,
) -> tuple[str | None, str | None]:
    """Validate optional query parameter filters for GET /api/recommendations."""
    errors: dict[str, str] = {}
    norm_priority: str | None = None
    norm_status: str | None = None

    if priority is not None and priority.strip() != "":
        candidate = priority.strip().lower()
        if candidate not in VALID_PRIORITIES:
            errors["priority"] = "Must be one of: critical, high, medium, low."
        else:
            norm_priority = candidate

    if status is not None and status.strip() != "":
        candidate = status.strip().lower()
        if candidate not in VALID_TASK_STATUSES:
            errors["status"] = "Must be one of: pending, in_progress, completed."
        else:
            norm_status = candidate

    if errors:
        raise ValidationError("Invalid filter parameters.", details=errors)

    return norm_priority, norm_status

