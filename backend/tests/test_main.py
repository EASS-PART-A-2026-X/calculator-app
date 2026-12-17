import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.mark.parametrize("path", ["/health", "/healthz"])
def test_health_check(client, path):
    response = client.get(path)
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


# --- Create -----------------------------------------------------------------


@pytest.mark.parametrize(
    ("operation", "a", "b", "expected"),
    [("add", 2, 3, 5), ("subtract", 2, 3, -1), ("multiply", 2, 3, 6), ("divide", 3, 2, 1.5)],
)
def test_create_computes_and_returns_201(client, operation, a, b, expected):
    response = client.post("/calculations", json={"operation": operation, "a": a, "b": b})

    assert response.status_code == 201
    body = response.json()
    assert body["id"] > 0
    assert body["operation"] == operation
    assert body["result"] == expected
    assert body["created_at"] and body["updated_at"]


@pytest.mark.parametrize(
    "payload",
    [
        {"operation": "modulo", "a": 1, "b": 2},  # unknown operation
        {"operation": "add", "a": 1},  # missing field
        {"operation": "add", "a": "one", "b": 2},  # wrong type
        {"operation": "add", "a": 1, "b": 2, "result": 99},  # client may not set result
        {"operation": "divide", "a": 1, "b": 0},  # divide by zero
        {"operation": "multiply", "a": 1e308, "b": 10},  # overflows to infinity
        {},
    ],
)
def test_create_rejects_invalid_payload_with_422(client, payload):
    response = client.post("/calculations", json=payload)

    assert response.status_code == 422
    assert client.get("/calculations").json() == []


# --- Read -------------------------------------------------------------------


def test_list_returns_all_in_creation_order(client, make_calculation):
    first = make_calculation("add", 1, 1)
    second = make_calculation("multiply", 4, 5)

    response = client.get("/calculations")

    assert response.status_code == 200
    assert [item["id"] for item in response.json()] == [first["id"], second["id"]]


def test_list_supports_pagination(client, make_calculation):
    ids = [make_calculation(a=index)["id"] for index in range(3)]

    response = client.get("/calculations", params={"offset": 1, "limit": 1})

    assert response.status_code == 200
    assert [item["id"] for item in response.json()] == [ids[1]]


@pytest.mark.parametrize("params", [{"limit": 0}, {"limit": 101}, {"offset": -1}])
def test_list_rejects_invalid_pagination_with_422(client, params):
    assert client.get("/calculations", params=params).status_code == 422


def test_read_one_returns_200(client, make_calculation):
    created = make_calculation("subtract", 10, 4)

    response = client.get(f"/calculations/{created['id']}")

    assert response.status_code == 200
    assert response.json() == created


def test_read_missing_returns_404(client):
    response = client.get("/calculations/999")

    assert response.status_code == 404
    assert response.json() == {"detail": "Calculation not found"}


def test_read_with_non_integer_id_returns_422(client):
    assert client.get("/calculations/abc").status_code == 422


# --- Update -----------------------------------------------------------------


def test_partial_update_recomputes_result(client, make_calculation):
    created = make_calculation("add", 2, 3)

    response = client.patch(f"/calculations/{created['id']}", json={"operation": "multiply"})

    assert response.status_code == 200
    body = response.json()
    assert (body["operation"], body["a"], body["b"], body["result"]) == ("multiply", 2, 3, 6)
    assert body["created_at"] == created["created_at"]
    assert body["updated_at"] >= created["updated_at"]
    assert client.get(f"/calculations/{created['id']}").json() == body


def test_update_missing_returns_404(client):
    assert client.patch("/calculations/999", json={"a": 1}).status_code == 404


@pytest.mark.parametrize(
    "payload",
    [
        {},  # nothing to change
        {"a": None},  # explicit null
        {"operation": "power"},  # unknown operation
        {"b": "two"},  # wrong type
        {"result": 42},  # read-only field
    ],
)
def test_update_rejects_invalid_payload_with_422(client, make_calculation, payload):
    created = make_calculation()

    response = client.patch(f"/calculations/{created['id']}", json=payload)

    assert response.status_code == 422
    assert client.get(f"/calculations/{created['id']}").json() == created


def test_update_that_would_divide_by_zero_returns_422(client, make_calculation):
    created = make_calculation("divide", 8, 2)

    response = client.patch(f"/calculations/{created['id']}", json={"b": 0})

    assert response.status_code == 422
    assert "cannot divide by zero" in response.text
    assert client.get(f"/calculations/{created['id']}").json()["b"] == 2


# --- Delete -----------------------------------------------------------------


def test_delete_returns_204_then_404(client, make_calculation):
    created = make_calculation()

    first = client.delete(f"/calculations/{created['id']}")
    assert first.status_code == 204
    assert first.content == b""

    assert client.get(f"/calculations/{created['id']}").status_code == 404
    # A repeated DELETE leaves the state unchanged and reports the row is gone.
    assert client.delete(f"/calculations/{created['id']}").status_code == 404


def test_delete_missing_returns_404(client):
    assert client.delete("/calculations/999").status_code == 404


# --- Persistence ------------------------------------------------------------


def test_data_survives_app_restart(database_url):
    with TestClient(create_app(database_url)) as first_run:
        kept = first_run.post("/calculations", json={"operation": "divide", "a": 9, "b": 3}).json()
        removed = first_run.post("/calculations", json={"operation": "add", "a": 1, "b": 1}).json()
        first_run.patch(f"/calculations/{kept['id']}", json={"a": 12})
        first_run.delete(f"/calculations/{removed['id']}")
    # Leaving the block runs shutdown, which disposes the engine like a stopped process.

    with TestClient(create_app(database_url)) as second_run:
        response = second_run.get("/calculations")

    assert response.status_code == 200
    rows = response.json()
    assert [row["id"] for row in rows] == [kept["id"]]
    assert (rows[0]["a"], rows[0]["result"]) == (12, 4)


def test_each_test_starts_with_an_empty_database(client):
    assert client.get("/calculations").json() == []


# --- API docs switch (security: no public /docs on the cloud) ---

DOC_PATHS = ["/docs", "/redoc", "/openapi.json"]


def docs_statuses(database_url: str, **kwargs) -> list[int]:
    with TestClient(create_app(database_url, **kwargs)) as test_client:
        return [test_client.get(path).status_code for path in DOC_PATHS]


def test_docs_are_on_by_default(database_url, monkeypatch):
    monkeypatch.delenv("API_DOCS", raising=False)
    monkeypatch.delenv("VERCEL", raising=False)
    assert docs_statuses(database_url) == [200, 200, 200]


def test_docs_are_off_with_api_docs_off(database_url, monkeypatch):
    monkeypatch.setenv("API_DOCS", "off")
    monkeypatch.delenv("VERCEL", raising=False)
    assert docs_statuses(database_url) == [404, 404, 404]


def test_docs_are_off_on_vercel(database_url, monkeypatch):
    monkeypatch.delenv("API_DOCS", raising=False)
    monkeypatch.setenv("VERCEL", "1")
    assert docs_statuses(database_url) == [404, 404, 404]


def test_api_docs_on_wins_over_vercel(database_url, monkeypatch):
    monkeypatch.setenv("API_DOCS", "on")
    monkeypatch.setenv("VERCEL", "1")
    assert docs_statuses(database_url) == [200, 200, 200]


def test_docs_argument_beats_the_environment(database_url, monkeypatch):
    monkeypatch.setenv("API_DOCS", "on")
    assert docs_statuses(database_url, docs=False) == [404, 404, 404]
