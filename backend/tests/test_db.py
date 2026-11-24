"""Engine setup. No real Postgres and no network: create_engine does not connect."""

import pytest
from sqlalchemy.pool import NullPool

from app.db import make_engine, normalize_url


@pytest.mark.parametrize("scheme", ["postgres", "postgresql"])
def test_postgres_urls_are_normalized(scheme):
    assert normalize_url(f"{scheme}://u:p@host:6543/db") == "postgresql+psycopg://u:p@host:6543/db"


def test_sqlite_url_is_unchanged():
    assert normalize_url("sqlite:///./x.db") == "sqlite:///./x.db"


def test_postgres_engine_is_serverless_friendly(monkeypatch):
    seen = {}
    monkeypatch.setattr("app.db.create_engine", lambda url, **kwargs: seen.update(url=url, **kwargs))
    make_engine("postgres://u:p@host:6543/db")
    assert seen["url"] == "postgresql+psycopg://u:p@host:6543/db"
    assert seen["poolclass"] is NullPool
    assert seen["pool_pre_ping"] is True
    assert seen["connect_args"] == {"prepare_threshold": None}


def test_postgres_engine_uses_psycopg_driver():
    assert make_engine("postgresql://u:p@host/db").dialect.driver == "psycopg"


def test_sqlite_engine_has_no_postgres_options(monkeypatch, tmp_path):
    seen = {}
    monkeypatch.setattr("app.db.create_engine", lambda url, **kwargs: seen.update(kwargs))
    make_engine(f"sqlite:///{tmp_path}/a.db")
    assert seen == {"connect_args": {"check_same_thread": False}}


def test_sqlite_engine_still_works(tmp_path):
    engine = make_engine(f"sqlite:///{tmp_path}/sub/a.db")
    assert engine.dialect.name == "sqlite"
    assert (tmp_path / "sub").is_dir()


def test_other_schemes_are_rejected():
    with pytest.raises(ValueError):
        make_engine("mysql://u:p@host/db")
