"""SQLite engine setup and per-request sessions."""

import os
from collections.abc import Iterator
from pathlib import Path

from fastapi import Request
from sqlalchemy.engine import Engine
from sqlmodel import Session, SQLModel, create_engine

DEFAULT_DATABASE_URL = "sqlite:///./data/calculato.db"


def make_engine(database_url: str | None = None) -> Engine:
    """Create an engine for a file-backed SQLite database, creating its folder if needed."""
    url = database_url or os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)
    if not url.startswith("sqlite:///"):
        raise ValueError("DATABASE_URL must be a file-backed sqlite:/// URL")
    Path(url.removeprefix("sqlite:///")).parent.mkdir(parents=True, exist_ok=True)
    # FastAPI runs sync endpoints in a thread pool, so connections cross threads.
    return create_engine(url, connect_args={"check_same_thread": False})


def init_db(engine: Engine) -> None:
    SQLModel.metadata.create_all(engine)


def get_session(request: Request) -> Iterator[Session]:
    """Yield one session per request; it is closed when the request ends."""
    with Session(request.app.state.engine) as session:
        yield session
