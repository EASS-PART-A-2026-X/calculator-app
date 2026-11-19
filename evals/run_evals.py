"""Run the eval dataset against the ai-service agent and write evals/results.md.

Run from the ai-service folder so its dependencies are available:
    cd ai-service
    uv run python ../evals/run_evals.py

Uses whatever model the environment selects (AI_MODEL unset = the offline rule parser).
A case passes when the agent returns the expected {operation, a, b}, or, for cases whose
expected value is null, when the agent refuses (raises) instead of guessing.
"""

import json
import platform
import sys
import time
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "ai-service"))

from app.agent import build_agent, model_from_env  # noqa: E402

TOLERANCE = 1e-9


def load_cases() -> list[dict]:
    lines = (HERE / "dataset.jsonl").read_text(encoding="utf-8").splitlines()
    return [json.loads(line) for line in lines if line.strip()]


def run_case(agent, case: dict) -> dict:
    started = time.perf_counter()
    got, error = None, None
    try:
        output = agent.run_sync(case["text"]).output
        got = {"operation": output.operation, "a": output.a, "b": output.b}
    except Exception as exc:  # any refusal or failure counts as "no answer"
        error = type(exc).__name__
    latency_ms = (time.perf_counter() - started) * 1000

    expected = case["expected"]
    if expected is None:
        passed = got is None
    else:
        passed = (
            got is not None
            and got["operation"] == expected["operation"]
            and abs(got["a"] - expected["a"]) < TOLERANCE
            and abs(got["b"] - expected["b"]) < TOLERANCE
        )
    return {**case, "got": got, "error": error, "passed": passed, "latency_ms": latency_ms}


def describe(value: dict | None, error: str | None = None) -> str:
    if value is None:
        return f"refused ({error})" if error else "refused"
    return f"{value['operation']} {value['a']:g} {value['b']:g}"


def write_results(rows: list[dict], model_name: str) -> str:
    passed = sum(row["passed"] for row in rows)
    latencies = sorted(row["latency_ms"] for row in rows)
    lines = [
        "# Eval results",
        "",
        f"- Date: {date.today().isoformat()}",
        f"- Model: `{model_name}`",
        f"- Python: {platform.python_version()}",
        f"- Cases: {len(rows)}",
        f"- **Accuracy: {passed}/{len(rows)} = {passed / len(rows):.1%}**",
        f"- Latency: median {latencies[len(latencies) // 2]:.2f} ms, max {latencies[-1]:.2f} ms (includes the tool call)",
        "",
        "## By category",
        "",
        "| Category | Passed | Total |",
        "| --- | --- | --- |",
    ]
    for category in dict.fromkeys(row["category"] for row in rows):
        group = [row for row in rows if row["category"] == category]
        lines.append(f"| {category} | {sum(r['passed'] for r in group)} | {len(group)} |")
    lines += ["", "## Per case", "", "| # | Category | Text | Expected | Got | Result | ms |", "| --- | --- | --- | --- | --- | --- | --- |"]
    for row in rows:
        lines.append(
            f"| {row['id']} | {row['category']} | {row['text']} | {describe(row['expected'])} | "
            f"{describe(row['got'], row['error'])} | {'PASS' if row['passed'] else 'FAIL'} | {row['latency_ms']:.2f} |"
        )
    failed = [row for row in rows if not row["passed"]]
    lines += ["", "## Known failures", ""]
    if failed:
        lines += [f"- #{row['id']} \"{row['text']}\": expected {describe(row['expected'])}, got {describe(row['got'], row['error'])}" for row in failed]
    else:
        lines.append("- none")
    return "\n".join(lines) + "\n"


def main() -> None:
    model = model_from_env()
    model_name = getattr(model, "model_name", str(model))
    agent = build_agent(model)
    rows = [run_case(agent, case) for case in load_cases()]
    for row in rows:
        print(f"{'PASS' if row['passed'] else 'FAIL'}  #{row['id']:<3} {row['text']!r:<40} -> {describe(row['got'], row['error'])}")
    report = write_results(rows, model_name)
    (HERE / "results.md").write_text(report, encoding="utf-8")
    passed = sum(row["passed"] for row in rows)
    print(f"\nAccuracy: {passed}/{len(rows)} = {passed / len(rows):.1%}  (written to evals/results.md)")


if __name__ == "__main__":
    main()
