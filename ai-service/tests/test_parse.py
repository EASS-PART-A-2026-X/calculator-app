"""Tests never call a real LLM: only the offline FunctionModel, TestModel and FunctionModel stand-ins."""

import time

import pytest
from fastapi.testclient import TestClient
from pydantic_ai import Agent
from pydantic_ai.exceptions import ModelHTTPError
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.models.test import TestModel

from app.agent import build_agent, model_from_env
from app.main import create_app
from app.schemas import ParsedCalculation


@pytest.fixture
def client():
    return TestClient(create_app())  # default = offline rule model


def parse(client, text):
    return client.post("/parse", json={"text": text})


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


@pytest.mark.parametrize(
    ("text", "operation", "a", "b"),
    [
        ("add 2 and 3", "add", 2, 3),
        ("what is 7 plus 5", "add", 7, 5),
        ("10 minus 4", "subtract", 10, 4),
        ("subtract 3 from 10", "subtract", 10, 3),
        ("6 times 7", "multiply", 6, 7),
        ("multiply 2.5 by 4", "multiply", 2.5, 4),
        ("divide 144 by 12", "divide", 144, 12),
        ("100 divided by 8", "divide", 100, 8),
        ("what is 15% of 80", "multiply", 0.15, 80),
        ("12 * 3", "multiply", 12, 3),
        ("9 / 3", "divide", 9, 3),
        ("5-3", "subtract", 5, 3),
        ("-5 plus 3", "add", -5, 3),
        ("add 1,000 and 2,500", "add", 1000, 2500),
    ],
)
def test_offline_parser_happy_paths(client, text, operation, a, b):
    response = parse(client, text)
    assert response.status_code == 200, response.text
    body = response.json()
    assert (body["operation"], body["a"], body["b"]) == (operation, pytest.approx(a), pytest.approx(b))
    assert body["explanation"]


def test_explanation_shows_the_checked_result(client):
    assert parse(client, "divide 144 by 12").json()["explanation"] == "144 ÷ 12 = 12"
    assert parse(client, "15% of 80").json()["explanation"] == "15% of 80 = 0.15 × 80 = 12"


@pytest.mark.parametrize("text", ["hello there", "add 5", "1 2 3 plus", "divide 5 by 0", "banana"])
def test_unparseable_text_is_422(client, text):
    response = parse(client, text)
    assert response.status_code == 422
    assert response.json()["detail"]


def test_empty_text_is_422(client):
    assert client.post("/parse", json={"text": ""}).status_code == 422


def test_testmodel_agent_returns_structured_output():
    output = {"operation": "multiply", "a": 3, "b": 4, "explanation": "3 × 4 = 12"}
    agent = Agent(TestModel(custom_output_args=output), output_type=ParsedCalculation)
    response = parse(TestClient(create_app(agent=agent)), "anything")
    assert response.status_code == 200
    assert response.json() == {"operation": "multiply", "a": 3.0, "b": 4.0, "explanation": "3 × 4 = 12"}


def test_agent_calls_the_calculate_tool():
    output = {"operation": "add", "a": 1, "b": 2, "explanation": "x"}
    agent = build_agent(TestModel(call_tools=["calculate_tool"], custom_output_args=output))
    result = agent.run_sync("add 1 and 2")
    assert result.output.operation == "add"
    calls = [p.tool_name for m in result.all_messages() for p in m.parts if p.part_kind == "tool-call"]
    assert "calculate_tool" in calls


def test_model_timeout_maps_to_504():
    def slow(messages, info):
        time.sleep(0.5)

    agent = Agent(FunctionModel(slow), output_type=ParsedCalculation)
    client = TestClient(create_app(agent=agent, timeout_seconds=0.05))
    assert parse(client, "add 1 and 2").status_code == 504


@pytest.mark.parametrize(("upstream", "expected"), [(429, 429), (504, 504), (500, 502)])
def test_provider_errors_map_to_http_codes(upstream, expected):
    def failing(messages, info):
        raise ModelHTTPError(status_code=upstream, model_name="fake")

    agent = Agent(FunctionModel(failing), output_type=ParsedCalculation)
    assert parse(TestClient(create_app(agent=agent)), "add 1 and 2").status_code == expected


def test_default_model_is_offline_without_env(monkeypatch):
    monkeypatch.delenv("AI_MODEL", raising=False)
    assert model_from_env().model_name == "offline-rules"


# ---- Groq selection (only checks which class is built; no call is made) ----


def test_groq_model_is_chosen_when_key_is_set(monkeypatch):
    from pydantic_ai.models.groq import GroqModel

    monkeypatch.delenv("AI_MODEL", raising=False)
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    monkeypatch.delenv("GROQ_MODEL", raising=False)
    model = model_from_env()
    assert isinstance(model, GroqModel)
    assert model.model_name == "openai/gpt-oss-20b"


def test_groq_model_name_can_be_overridden(monkeypatch):
    monkeypatch.delenv("AI_MODEL", raising=False)
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    monkeypatch.setenv("GROQ_MODEL", "openai/gpt-oss-120b")
    assert model_from_env().model_name == "openai/gpt-oss-120b"


def test_ai_model_wins_over_groq(monkeypatch):
    monkeypatch.setenv("AI_MODEL", "ollama:llama3.2")
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    assert model_from_env() == "ollama:llama3.2"


def test_offline_model_when_nothing_is_set(monkeypatch):
    monkeypatch.delenv("AI_MODEL", raising=False)
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    assert isinstance(model_from_env(), FunctionModel)


# ---- internal token ----


def test_parse_needs_no_token_when_disabled(client, monkeypatch):
    monkeypatch.delenv("AI_SERVICE_TOKEN", raising=False)
    assert parse(client, "add 2 and 3").status_code == 200


def test_parse_requires_the_token_when_enabled(client, monkeypatch):
    monkeypatch.setenv("AI_SERVICE_TOKEN", "s3cret")
    body = {"text": "add 2 and 3"}
    assert client.post("/parse", json=body).status_code == 401  # missing
    assert client.post("/parse", json=body, headers={"X-Internal-Token": "nope"}).status_code == 401  # wrong
    assert client.post("/parse", json=body, headers={"X-Internal-Token": "s3cret"}).status_code == 200  # right


def test_health_stays_open_when_token_is_enabled(client, monkeypatch):
    monkeypatch.setenv("AI_SERVICE_TOKEN", "s3cret")
    assert client.get("/health").status_code == 200


# --- security: API docs switch and output limits ---

DOC_PATHS = ["/docs", "/redoc", "/openapi.json"]


def docs_statuses(**kwargs) -> list[int]:
    client = TestClient(create_app(**kwargs))
    return [client.get(path).status_code for path in DOC_PATHS]


def test_docs_are_on_by_default(monkeypatch):
    monkeypatch.delenv("API_DOCS", raising=False)
    monkeypatch.delenv("VERCEL", raising=False)
    assert docs_statuses() == [200, 200, 200]


def test_docs_are_off_with_api_docs_off(monkeypatch):
    monkeypatch.setenv("API_DOCS", "off")
    monkeypatch.delenv("VERCEL", raising=False)
    assert docs_statuses() == [404, 404, 404]


def test_docs_are_off_on_vercel(monkeypatch):
    monkeypatch.delenv("API_DOCS", raising=False)
    monkeypatch.setenv("VERCEL", "1")
    assert docs_statuses() == [404, 404, 404]


def test_api_docs_on_wins_over_vercel(monkeypatch):
    monkeypatch.setenv("API_DOCS", "on")
    monkeypatch.setenv("VERCEL", "1")
    assert docs_statuses() == [200, 200, 200]


@pytest.mark.parametrize(
    "bad_output",
    [
        {"operation": "add", "a": float("nan"), "b": 2, "explanation": "x"},
        {"operation": "add", "a": 1, "b": float("inf"), "explanation": "x"},
        {"operation": "add", "a": float("-inf"), "b": 2, "explanation": "x"},
        {"operation": "add", "a": 1, "b": 2, "explanation": "x" * 301},
    ],
)
def test_out_of_limit_model_output_is_422_not_500(bad_output):
    agent = Agent(TestModel(custom_output_args=bad_output), output_type=ParsedCalculation)
    response = parse(TestClient(create_app(agent=agent)), "anything")
    assert response.status_code == 422
    assert response.json()["detail"] == "The model did not return a usable calculation."


def test_explanation_of_exactly_300_characters_is_accepted():
    output = {"operation": "add", "a": 1, "b": 2, "explanation": "x" * 300}
    agent = Agent(TestModel(custom_output_args=output), output_type=ParsedCalculation)
    assert parse(TestClient(create_app(agent=agent)), "anything").status_code == 200
