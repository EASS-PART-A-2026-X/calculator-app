"""Vercel entrypoint: Vercel looks for a FastAPI `app` in index.py."""

from app.main import app

__all__ = ["app"]
