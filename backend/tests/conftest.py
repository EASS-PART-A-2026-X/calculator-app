from collections.abc import Callable, Iterator

import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture
def database_url(tmp_path) -> str:
    """A fresh SQLite file per test, so tests never share or leak data."""
    return f"sqlite:///{(tmp_path / 'test.db').as_posix()}"


@pytest.fixture
def client(database_url: str) -> Iterator[TestClient]:
    # Using TestClient as a context manager runs the app's startup and shutdown.
    with TestClient(create_app(database_url)) as test_client:
        yield test_client


@pytest.fixture
def make_calculation(client: TestClient) -> Callable[..., dict]:
    def _make(operation: str = "add", a: float = 2, b: float = 3) -> dict:
        response = client.post("/calculations", json={"operation": operation, "a": a, "b": b})
        assert response.status_code == 201, response.text
        return response.json()

    return _make
