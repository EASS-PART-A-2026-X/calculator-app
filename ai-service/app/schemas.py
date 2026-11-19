"""Request/response shapes of the AI service."""

from typing import Literal

from pydantic import BaseModel, Field

Operation = Literal["add", "subtract", "multiply", "divide"]


class ParseRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class ParsedCalculation(BaseModel):
    """The structured answer the agent must produce (and the body returned by POST /parse)."""

    operation: Operation
    a: float
    b: float
    explanation: str
