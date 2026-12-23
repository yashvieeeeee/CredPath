"""Production WSGI entrypoint for Gunicorn and other POSIX WSGI servers."""

from app import create_app

app = create_app()
