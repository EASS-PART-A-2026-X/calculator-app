"""The Pydantic AI agent: structured output + one tool. The model comes from the environment."""

import os

from pydantic_ai import Agent
from pydantic_ai.models import Model
from pydantic_ai.models.function import FunctionModel

from app.offline import calculate_tool, offline_model
from app.schemas import ParsedCalculation

DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b"

INSTRUCTIONS = (
    "Turn the user's sentence into one calculation with exactly two numbers. "
    "Call the calculate_tool tool to check the arithmetic, then answer with operation "
    "(add, subtract, multiply or divide), a, b and a one-line explanation. "
    "'X% of Y' is multiply with a = X/100 and b = Y."
)


def model_from_env() -> Model | str:
    """AI_MODEL set -> that provider. Else GROQ_API_KEY set -> Groq. Else the offline rule parser."""
    name = os.environ.get("AI_MODEL", "").strip()
    if not name:
        groq_key = os.environ.get("GROQ_API_KEY", "").strip()
        if groq_key:
            from pydantic_ai.models.groq import GroqModel
            from pydantic_ai.providers.groq import GroqProvider

            # openai/gpt-oss-20b: a current Groq production model that supports tool calling.
            return GroqModel(
                os.environ.get("GROQ_MODEL", "").strip() or DEFAULT_GROQ_MODEL, provider=GroqProvider(api_key=groq_key)
            )
        return FunctionModel(offline_model, model_name="offline-rules")
    base_url = os.environ.get("AI_BASE_URL", "").strip()
    if base_url:  # any OpenAI-compatible server, e.g. a local Ollama
        from pydantic_ai.models.openai import OpenAIChatModel
        from pydantic_ai.providers.openai import OpenAIProvider

        provider = OpenAIProvider(base_url=base_url, api_key=os.environ.get("AI_API_KEY", "none"))
        return OpenAIChatModel(name, provider=provider)
    return name  # e.g. "ollama:llama3.2"


def build_agent(model: Model | str | None = None) -> Agent[None, ParsedCalculation]:
    return Agent(
        model if model is not None else model_from_env(),
        output_type=ParsedCalculation,
        instructions=INSTRUCTIONS,
        tools=[calculate_tool],
        retries=1,
    )
