"""Offline rule-based parser. It is the default "model", so everything works with no API key."""

import re

from pydantic_ai import ModelRetry
from pydantic_ai.messages import ModelMessage, ModelResponse, ToolCallPart, ToolReturnPart, UserPromptPart
from pydantic_ai.models.function import AgentInfo

from app.schemas import Operation

SYMBOLS = {"add": "+", "subtract": "−", "multiply": "×", "divide": "÷"}

# A number that is not glued to a digit before it, so "5-3" is 5 and 3 (not 5 and -3).
NUMBER = re.compile(r"(?<![\d.])-?\d+(?:\.\d+)?")

# (keywords, operation), checked in this order; the first match wins.
KEYWORDS: list[tuple[tuple[str, ...], Operation]] = [
    (("divided by", "divide", "over"), "divide"),
    (("multiplied by", "multiply", "times"), "multiply"),
    (("subtract", "minus", "less", "take away"), "subtract"),
    (("plus", "add", "sum of"), "add"),
]
SYMBOL_OPS: dict[str, Operation] = {
    "+": "add",
    "-": "subtract",
    "*": "multiply",
    "×": "multiply",
    "x": "multiply",
    "/": "divide",
    "÷": "divide",
}


class Unparseable(Exception):
    """The text is not a calculation we understand."""


def compute(operation: Operation, a: float, b: float) -> float:
    if operation == "add":
        return a + b
    if operation == "subtract":
        return a - b
    if operation == "multiply":
        return a * b
    if b == 0:
        raise ValueError("cannot divide by zero")
    return a / b


def show(number: float) -> str:
    return str(int(number)) if float(number).is_integer() else str(number)


def parse_text(text: str) -> tuple[Operation, float, float, str]:
    """Return (operation, a, b, how a percentage was read; empty for other operations)."""
    cleaned = re.sub(r"(?<=\d),(?=\d{3})", "", text.lower().strip())
    numbers = [float(n) for n in NUMBER.findall(cleaned)]
    if len(numbers) != 2:
        raise Unparseable("I need exactly two numbers, for example 'add 2 and 3'.")
    first, second = numbers

    if ("%" in cleaned and " of " in cleaned) or "percent of" in cleaned:
        return "multiply", first / 100, second, f"{show(first)}% of {show(second)}"

    operation: Operation | None = None
    for words, name in KEYWORDS:
        if any(re.search(rf"\b{word}\b", cleaned) for word in words):
            operation = name
            break
    if operation is None:
        symbol = re.search(r"\d\s*([+\-*/×÷x])\s*-?\d", cleaned)
        if symbol:
            operation = SYMBOL_OPS[symbol.group(1)]
    if operation is None:
        raise Unparseable("I could not find an operation (add, subtract, multiply, divide).")

    # "subtract 3 from 10" means 10 - 3
    if operation == "subtract" and re.search(r"\bsubtract\b.*\bfrom\b", cleaned):
        first, second = second, first
    if operation == "divide" and second == 0:
        raise Unparseable("Division by zero is not possible.")
    return operation, first, second, ""


def _user_text(messages: list[ModelMessage]) -> str:
    for message in messages:
        for part in getattr(message, "parts", []):
            if isinstance(part, UserPromptPart) and isinstance(part.content, str):
                return part.content
    return ""


def _tool_result(messages: list[ModelMessage]) -> float | None:
    for message in messages:
        for part in getattr(message, "parts", []):
            if isinstance(part, ToolReturnPart):
                return float(part.content)
    return None


def offline_model(messages: list[ModelMessage], info: AgentInfo) -> ModelResponse:
    """FunctionModel body. Step 1: call the calculate tool. Step 2: return the structured answer."""
    operation, a, b, percent_text = parse_text(_user_text(messages))
    result = _tool_result(messages)
    if result is None:
        return ModelResponse(parts=[ToolCallPart("calculate_tool", {"operation": operation, "a": a, "b": b})])
    if percent_text:
        reading = f"{percent_text} = {show(a)} × {show(b)}"
    else:
        reading = f"{show(a)} {SYMBOLS[operation]} {show(b)}"
    args = {"operation": operation, "a": a, "b": b, "explanation": f"{reading} = {show(result)}"}
    return ModelResponse(parts=[ToolCallPart(info.output_tools[0].name, args)])


def calculate_tool(operation: Operation, a: float, b: float) -> float:
    """Tool the agent calls to double-check the arithmetic."""
    try:
        return compute(operation, a, b)
    except ValueError as error:
        raise ModelRetry(str(error)) from error
