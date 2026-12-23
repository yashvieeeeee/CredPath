"""CredPath Flask application factory, CORS setup, blueprints, and error handlers."""

from __future__ import annotations

import logging
import sqlite3
import time

from flask import Flask, g, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

import db
from config import Config
from responses import error_response
from routes.analysis import analysis_bp
from routes.health import health_bp
from routes.profile import profile_bp
from routes.progress import progress_bp
from routes.recommendations import recommendations_bp
from validators import ValidationError


def create_app(test_config: dict | None = None) -> Flask:
    """Create and configure the CredPath Flask application."""
    app = Flask(__name__)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    # Privacy-safe request logger (logs method, path, status, latency — never financial payloads).
    logger = logging.getLogger("credpath")
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("[%(asctime)s] %(levelname)s %(message)s"))
        logger.addHandler(handler)
    logger.setLevel(logging.INFO)

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        methods=["GET", "POST", "PATCH", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )

    db.init_app(app)

    # Register API blueprints
    app.register_blueprint(health_bp)
    app.register_blueprint(profile_bp)
    app.register_blueprint(analysis_bp)
    app.register_blueprint(recommendations_bp)
    app.register_blueprint(progress_bp)

    @app.before_request
    def _track_start_time() -> None:
        g.request_start = time.perf_counter()

    @app.after_request
    def _after_request(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        if not app.config.get("TESTING"):
            start = getattr(g, "request_start", None)
            elapsed_ms = round((time.perf_counter() - start) * 1000, 1) if start else 0.0
            logger.info("%s %s -> %s (%.1f ms)", request.method, request.path, response.status_code, elapsed_ms)
        return response

    # Centralised error handlers returning consistent JSON envelopes
    @app.errorhandler(ValidationError)
    def handle_validation_error(exc: ValidationError):
        return error_response(
            exc.code,
            exc.message,
            status_code=400,
            details=exc.details or None,
        )

    @app.errorhandler(sqlite3.IntegrityError)
    def handle_integrity_error(_exc: sqlite3.IntegrityError):
        return error_response(
            "CONSTRAINT_VIOLATION",
            "The submitted data violated a database integrity constraint.",
            status_code=400,
        )

    @app.errorhandler(404)
    def handle_not_found(_exc: HTTPException):
        return error_response(
            "NOT_FOUND",
            "The requested resource was not found.",
            status_code=404,
        )

    @app.errorhandler(405)
    def handle_method_not_allowed(_exc: HTTPException):
        return error_response(
            "METHOD_NOT_ALLOWED",
            f"HTTP method {request.method} is not allowed for this endpoint.",
            status_code=405,
        )

    @app.errorhandler(413)
    def handle_payload_too_large(_exc: HTTPException):
        return error_response(
            "PAYLOAD_TOO_LARGE",
            "Request payload exceeds the maximum allowed size.",
            status_code=413,
        )

    @app.errorhandler(Exception)
    def handle_unexpected_error(exc: Exception):
        if app.config.get("DEBUG"):
            logger.exception("Unhandled exception on %s %s", request.method, request.path)
        else:
            logger.error("Unhandled exception type=%s on %s %s", type(exc).__name__, request.method, request.path)
        return error_response(
            "INTERNAL_ERROR",
            "An unexpected error occurred while processing your request.",
            status_code=500,
        )

    return app


if __name__ == "__main__":
    application = create_app()
    application.run(
        host="0.0.0.0",
        port=application.config["PORT"],
        debug=application.config["DEBUG"],
    )

