"""Request/response shapes of the AI service."""

from typing import Literal

from pydantic import BaseModel, Field

Operation = Literal["add", "subtract", "multiply", "divide"]


class ParseRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class ParsedCalculation(BaseModel):
    """The structured answer the agent must produce (and the body returned by POST /parse)."""

    # Security: a model answer outside these limits is a model failure (422), never a 500 or a huge reply.
    operation: Operation
    a: float = Field(allow_inf_nan=False)
    b: float = Field(allow_inf_nan=False)
    explanation: str = Field(max_length=300)
