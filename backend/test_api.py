import pytest
from fastapi.testclient import TestClient

from main import app, calculate


client = TestClient(app)


def test_health_check() -> None:
    response = client.get("/")
    assert response.status_code == 200
    assert response.json() == {"message": "Calculator API is running"}


def test_operational_health_endpoints() -> None:
    health = client.get("/healthz")
    readiness = client.get("/readyz")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert readiness.status_code == 200
    assert readiness.json()["status"] == "ready"
    assert readiness.json()["mqtt"]["configured"] is False


def test_basic_operations() -> None:
    cases = [
        ("add", 2, 3, 5),
        ("subtract", 2, 3, -1),
        ("multiply", 2, 3, 6),
        ("divide", 2, 3, 2 / 3),
    ]
    for operation, a, b, expected in cases:
        response = client.post(
            "/calculate",
            json={"operation": operation, "a": a, "b": b},
        )
        assert response.status_code == 200
        assert response.json()["result"] == expected


def test_division_by_zero() -> None:
    response = client.post(
        "/calculate",
        json={"operation": "divide", "a": 4, "b": 0},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "cannot divide by zero"


def test_invalid_requests() -> None:
    cases = [
        {"operation": "modulo", "a": 2, "b": 3},
        {"operation": "add", "a": "not-a-number", "b": 1},
        {"operation": "add", "a": "Infinity", "b": 1},
        {"operation": "add", "a": 1},
    ]
    for payload in cases:
        assert client.post("/calculate", json=payload).status_code == 422


def test_calculate_rejects_unsupported_operation() -> None:
    with pytest.raises(ValueError, match="unsupported operation"):
        calculate("modulo", 2, 3)
