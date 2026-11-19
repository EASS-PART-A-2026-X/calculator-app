# AI service

Turns a sentence ("what is 15% of 80") into a structured calculation. Only the backend calls it; the browser never does.

- `GET /health` → `{"status": "ok"}`
- `POST /parse` with `{"text": "divide 144 by 12"}` → `{"operation": "divide", "a": 144, "b": 12, "explanation": "144 ÷ 12 = 12"}`

| Status | Meaning |
| --- | --- |
| 422 | the text is not a calculation (or the body is invalid) |
| 429 | the model provider rate-limited us |
| 504 | the model timed out (`AI_MODEL_TIMEOUT_SECONDS`, default 20) |
| 502 | any other model/provider failure |

## How it works

`app/agent.py` builds a Pydantic AI `Agent` with `output_type=ParsedCalculation` (structured output) and one tool,
`calculate_tool`, that double-checks the arithmetic. `app/main.py` maps failures to HTTP codes.

**No key needed.** With `AI_MODEL` unset, the model is an offline `FunctionModel` (`app/offline.py`): a rule parser that
understands add/plus, minus/subtract (including "subtract 3 from 10"), times/multiply, divided by, symbols (`+ - * / × ÷`),
"X% of Y", decimals, negatives and thousands separators. It still goes through the agent: first the tool call, then the structured answer.

**Optional real model** (never needed for tests or Compose):

```bash
uv sync --extra openai
AI_MODEL=ollama:llama3.2 uv run uvicorn app.main:app --port 8001              # provider string
AI_MODEL=llama3.2 AI_BASE_URL=http://localhost:11434/v1 uv run uvicorn ...    # OpenAI-compatible URL
```

## Run and test

```bash
uv sync
uv run uvicorn app.main:app --port 8001
curl -s localhost:8001/parse -H 'content-type: application/json' -d '{"text":"add 2 and 3"}'
uv run pytest -q       # tests use TestModel / FunctionModel only, never a real LLM
```

Docker: `docker build -t calculato-ai-service . && docker run -p 8001:8001 calculato-ai-service` (multi-stage, non-root).
