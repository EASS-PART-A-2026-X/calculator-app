"""FastAPI calculator backend."""

import math
from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, field_validator


app = FastAPI(title="Calculator API", version="1.0.0")


class CalculationRequest(BaseModel):
    """Operands and operation for one calculation."""

    operation: Literal["add", "subtract", "multiply", "divide"]
    a: float
    b: float

    @field_validator("a", "b")
    @classmethod
    def operands_must_be_finite(cls, value: float) -> float:
        if not math.isfinite(value):
            raise ValueError("operands must be finite numbers")
        return value


def calculate(operation: str, a: float, b: float) -> float:
    """Apply a supported arithmetic operation."""
    if operation == "add":
        return a + b
    if operation == "subtract":
        return a - b
    if operation == "multiply":
        return a * b
    if operation == "divide":
        if b == 0:
            raise HTTPException(status_code=400, detail="cannot divide by zero")
        return a / b
    raise ValueError(f"unsupported operation: {operation}")


@app.get("/")
def read_root() -> dict[str, str]:
    return {"message": "Calculator API is running"}


@app.post("/calculate")
def perform_calculation(request: CalculationRequest) -> dict[str, float | str]:
    result = calculate(request.operation, request.a, request.b)
    return {
        "operation": request.operation,
        "a": request.a,
        "b": request.b,
        "result": result,
    }
