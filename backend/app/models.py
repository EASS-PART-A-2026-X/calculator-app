"""Database table and request/response schemas for saved calculations."""

import math
from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, field_validator, model_validator
from pydantic import Field as PydanticField
from sqlmodel import Field, SQLModel

Operation = Literal["add", "subtract", "multiply", "divide"]


def utc_now() -> datetime:
    return datetime.now(UTC)


def calculate(operation: str, a: float, b: float) -> float:
    """Apply a supported operation and reject results that cannot be stored."""
    if operation == "add":
        result = a + b
    elif operation == "subtract":
        result = a - b
    elif operation == "multiply":
        result = a * b
    elif operation == "divide":
        if b == 0:
            raise ValueError("cannot divide by zero")
        result = a / b
    else:
        raise ValueError(f"unsupported operation: {operation}")
    if not math.isfinite(result):
        raise ValueError("result is not a finite number")
    return result


def _require_finite(value: float | None) -> float | None:
    if value is not None and not math.isfinite(value):
        raise ValueError("must be a finite number")
    return value


class Calculation(SQLModel, table=True):
    """A saved calculation. The server always computes `result`."""

    id: int | None = Field(default=None, primary_key=True)
    operation: str = Field(max_length=16)
    a: float
    b: float
    result: float
    # Security: whose row this is (the browser's X-Client-Id, or "public"). Only on the table:
    # it is never in a request body or a response, so a client cannot set or read it.
    owner_id: str = Field(max_length=36, index=True)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class CalculationCreate(BaseModel):
    """Body for POST /calculations."""

    model_config = ConfigDict(extra="forbid")

    operation: Operation
    a: float
    b: float

    _finite_operands = field_validator("a", "b")(_require_finite)

    @model_validator(mode="after")
    def operation_must_be_computable(self) -> CalculationCreate:
        calculate(self.operation, self.a, self.b)
        return self


class CalculationUpdate(BaseModel):
    """Body for PATCH /calculations/{id}. Send only the fields to change."""

    model_config = ConfigDict(extra="forbid")

    operation: Operation | None = None
    a: float | None = None
    b: float | None = None

    _finite_operands = field_validator("a", "b")(_require_finite)

    @model_validator(mode="after")
    def at_least_one_non_null_field(self) -> CalculationUpdate:
        if not self.model_fields_set:
            raise ValueError("provide at least one of: operation, a, b")
        for name in self.model_fields_set:
            if getattr(self, name) is None:
                raise ValueError(f"{name} may not be null")
        return self


class CalculationPublic(BaseModel):
    """Response shape for a saved calculation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    operation: Operation
    a: float
    b: float
    result: float
    created_at: datetime
    updated_at: datetime


class AIParseRequest(BaseModel):
    """Body for POST /ai/parse: a sentence like "what is 15% of 80"."""

    model_config = ConfigDict(extra="forbid")

    text: str = PydanticField(min_length=1, max_length=500)


class AIParseResponse(BaseModel):
    """What the AI understood. The user can save it through the normal POST /calculations."""

    operation: Operation
    a: float
    b: float
    explanation: str
