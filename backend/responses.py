"""Consistent JSON response envelopes and shared API constants."""

from __future__ import annotations

from typing import Any

from flask import Response, jsonify

EDUCATIONAL_DISCLAIMER = (
    "Self-reported educational analysis only. CredPath does not access live "
    "CIBIL or credit bureau data and does not promise specific score increases."
)


def success_response(
    data: Any,
    status_code: int = 200,
    *,
    is_demo: bool = False,
    disclaimer: str = EDUCATIONAL_DISCLAIMER,
    extra_meta: dict[str, Any] | None = None,
) -> tuple[Response, int]:
    """Return a standardised success JSON response tuple."""
    meta: dict[str, Any] = {
        "is_demo": bool(is_demo),
        "disclaimer": disclaimer,
    }
    if extra_meta:
        meta.update(extra_meta)

    return jsonify({"success": True, "data": data, "meta": meta}), status_code


def error_response(
    code: str,
    message: str,
    status_code: int = 400,
    *,
    details: dict[str, Any] | None = None,
) -> tuple[Response, int]:
    """Return a standardised error JSON response tuple."""
    payload: dict[str, Any] = {
        "success": False,
        "error": {
            "code": code,
            "message": message,
        },
    }
    if details:
        payload["error"]["details"] = details
    return jsonify(payload), status_code

