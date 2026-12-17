"""SQLite engine setup and per-request sessions."""

import os
from collections.abc import Iterator
from pathlib import Path

from fastapi import Request
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.pool import NullPool
from sqlmodel import Session, SQLModel, create_engine

DEFAULT_DATABASE_URL = "sqlite:///./data/calculato.db"


def normalize_url(url: str) -> str:
    """Accept postgres:// and postgresql:// (what Supabase shows) and use the psycopg 3 driver."""
    url = url.strip()  # a value pasted into a dashboard often ends with a newline
    for old in ("postgres://", "postgresql://"):
        if url.startswith(old):
            return "postgresql+psycopg://" + url.removeprefix(old)
    return url


def make_engine(database_url: str | None = None) -> Engine:
    """Create an engine for SQLite (default, local) or Postgres (cloud)."""
    url = normalize_url(database_url or os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL))
    if url.startswith("postgresql+psycopg://"):
        # Serverless: no pool, because each function instance is short-lived.
        # prepare_threshold=None is required by Supabase's transaction pooler (port 6543).
        return create_engine(url, poolclass=NullPool, pool_pre_ping=True, connect_args={"prepare_threshold": None})
    if not url.startswith("sqlite:///"):
        raise ValueError("DATABASE_URL must be a sqlite:/// or postgres(ql):// URL")
    Path(url.removeprefix("sqlite:///")).parent.mkdir(parents=True, exist_ok=True)
    # FastAPI runs sync endpoints in a thread pool, so connections cross threads.
    return create_engine(url, connect_args={"check_same_thread": False})


def init_db(engine: Engine) -> None:
    SQLModel.metadata.create_all(engine)
    upgrade_schema(engine)


def upgrade_schema(engine: Engine) -> None:
    """Add owner_id to a table created before per-browser ownership. Safe to run again and again.

    create_all never changes an existing table, and we have no migration tool (kept simple on purpose).
    Old rows get the shared "public" owner, which is exactly how they behaved before.
    """
    columns = {column["name"] for column in inspect(engine).get_columns("calculation")}
    if "owner_id" in columns:
        return  # new database, or already upgraded: nothing to do (and no table lock on a cold start)
    # IF NOT EXISTS (Postgres only) keeps two cold starts that upgrade at the same moment from failing.
    if_not_exists = "IF NOT EXISTS " if engine.dialect.name == "postgresql" else ""
    with engine.begin() as connection:
        connection.execute(
            text(f"ALTER TABLE calculation ADD COLUMN {if_not_exists}owner_id VARCHAR(36) NOT NULL DEFAULT 'public'")
        )
        connection.execute(text("CREATE INDEX IF NOT EXISTS ix_calculation_owner_id ON calculation (owner_id)"))


def get_session(request: Request) -> Iterator[Session]:
    """Yield one session per request; it is closed when the request ends."""
    with Session(request.app.state.engine) as session:
        yield session
