"""The AI service is always mocked (httpx.MockTransport); no network, no real model."""

import httpx
import pytest
from fastapi.testclient import TestClient

from app.ai_client import AIClient
from app.main import create_app

GOOD = {"operation": "multiply", "a": 0.15, "b": 80.0, "explanation": "15% of 80 = 0.15 × 80 = 12"}


def make_client(database_url: str, handler, retries: int = 1) -> TestClient:
    ai = AIClient(base_url="http://ai.test", retries=retries, backoff=0, transport=httpx.MockTransport(handler))
    return TestClient(create_app(database_url, ai_client=ai))


def post_parse(client: TestClient, text: str = "what is 15% of 80"):
    return client.post("/ai/parse", json={"text": text})


def test_parse_success(database_url):
    seen = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append((request.method, request.url.path, request.read()))
        return httpx.Response(200, json=GOOD)

    with make_client(database_url, handler) as client:
        response = post_parse(client)
    assert response.status_code == 200
    assert response.json() == GOOD
    assert seen[0][:2] == ("POST", "/parse")
    assert b"15% of 80" in seen[0][2]


def test_ai_down_gives_503(database_url):
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused")

    with make_client(database_url, handler) as client:
        response = post_parse(client)
    assert response.status_code == 503
    assert "AI assistant unavailable" in response.json()["detail"]


def test_ai_timeout_gives_503(database_url):
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("too slow")

    with make_client(database_url, handler) as client:
        assert post_parse(client).status_code == 503


@pytest.mark.parametrize("upstream", [429, 504, 500, 502])
def test_ai_error_statuses_give_503(database_url, upstream):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(upstream, json={"detail": "nope"})

    with make_client(database_url, handler) as client:
        assert post_parse(client).status_code == 503


def test_network_errors_are_retried_then_succeed(database_url):
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(1)
        if len(calls) == 1:
            raise httpx.ConnectError("blip")
        return httpx.Response(200, json=GOOD)

    with make_client(database_url, handler) as client:
        assert post_parse(client).status_code == 200
    assert len(calls) == 2


def test_5xx_is_retried_but_429_is_not(database_url):
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(1)
        return httpx.Response(500)

    with make_client(database_url, handler, retries=2) as client:
        assert post_parse(client).status_code == 503
    assert len(calls) == 3  # first try + 2 retries

    calls.clear()

    def rate_limited(request: httpx.Request) -> httpx.Response:
        calls.append(1)
        return httpx.Response(429, json={"detail": "slow down"})

    with make_client(database_url, rate_limited, retries=2) as client:
        assert post_parse(client).status_code == 503
    assert len(calls) == 1


def test_unparseable_text_passes_through_as_422(database_url):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(422, json={"detail": "I need exactly two numbers."})

    with make_client(database_url, handler) as client:
        response = post_parse(client, "hello")
    assert response.status_code == 422
    assert response.json()["detail"] == "I need exactly two numbers."


def test_bad_request_body_is_422_and_never_reaches_the_ai(database_url):
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("AI must not be called")

    with make_client(database_url, handler) as client:
        assert client.post("/ai/parse", json={"text": ""}).status_code == 422
        assert client.post("/ai/parse", json={}).status_code == 422


def test_crud_works_while_the_ai_is_down(database_url):
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("down")

    with make_client(database_url, handler) as client:
        assert post_parse(client).status_code == 503

        created = client.post("/calculations", json={"operation": "add", "a": 1, "b": 2})
        assert created.status_code == 201
        item_id = created.json()["id"]
        assert client.get("/calculations").json()[0]["result"] == 3
        assert client.patch(f"/calculations/{item_id}", json={"b": 5}).json()["result"] == 6
        assert client.delete(f"/calculations/{item_id}").status_code == 204
        assert client.get("/health").status_code == 200


def test_internal_token_header_is_sent_when_configured(database_url, monkeypatch):
    monkeypatch.setenv("AI_SERVICE_TOKEN", "secret-for-test")
    seen = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request.headers.get("x-internal-token"))
        return httpx.Response(200, json=GOOD)

    ai = AIClient(base_url="http://ai.test", transport=httpx.MockTransport(handler))
    ai.parse("what is 15% of 80")
    assert seen == ["secret-for-test"]


def test_internal_token_header_is_absent_when_not_configured(monkeypatch):
    monkeypatch.delenv("AI_SERVICE_TOKEN", raising=False)
    seen = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append("x-internal-token" in request.headers)
        return httpx.Response(200, json=GOOD)

    AIClient(base_url="http://ai.test", transport=httpx.MockTransport(handler)).parse("x")
    assert seen == [False]


def test_503_detail_is_fixed_and_hides_the_upstream_message(database_url):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"detail": "secret upstream reason"})

    with make_client(database_url, handler) as client:
        response = post_parse(client)
    assert response.status_code == 503
    assert response.json()["detail"] == "AI assistant unavailable. Try again later."
    assert "401" not in response.text and "secret" not in response.text
