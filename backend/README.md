# CALCULATO APP backend

A FastAPI service that saves calculations to SQLite and exposes full CRUD over them. You send an operation and two operands, and the server computes, stores and returns the result.

## Requirements

- Python 3.12 or newer
- [uv](https://docs.astral.sh/uv/): `pip install uv` (or see the uv install docs)
- Docker, only needed to build the container image

## Setup from a fresh clone

```bash
git clone https://github.com/EASS-PART-A-2026-X/calculator-app.git
cd calculator-app/backend
uv sync
```

`uv sync` creates `.venv/` and installs the exact versions pinned in `uv.lock`, including the dev tools (pytest, httpx).

## Run

```bash
uv run uvicorn app.main:app --reload
```

- API: <http://127.0.0.1:8000>
- Interactive docs: <http://127.0.0.1:8000/docs>

Data is stored in `./data/calculato.db`, which is created on first start and survives restarts. To use another file, set `DATABASE_URL`, for example `DATABASE_URL=sqlite:///./other.db`. Only file-backed `sqlite:///` URLs are accepted.

## Test

```bash
uv run pytest
```

Each test gets its own temporary SQLite file, so the tests never touch `./data`. The suite covers every endpoint and status code (200, 201, 204, 404, 422), validation rules, and a restart test. That test writes data, shuts the app down, starts a new app on the same file, and checks that the data is still there.

## Docker

```bash
docker build -t calculato-backend .
docker run -p 8000:8000 -v calculato-data:/app/data calculato-backend
```

The `calculato-data` volume holds the database, so data survives container restarts and re-creation. The image is is a multi-stage build on `python:3.14-slim` (uv installs the locked dependencies in a builder stage), runs as a non-root user, and serves on port 8000. Its healthcheck calls `GET /health`.

## API

| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| `POST` | `/calculations` | 201 with the saved calculation | 400 bad `X-Client-Id`, 409 owner limit, 422, 503 storage limit |
| `GET` | `/calculations?offset=0&limit=100` | 200 with a list | 400 bad `X-Client-Id`, 422 for bad paging (`limit` 1–100, `offset` ≥ 0) |
| `GET` | `/calculations/{id}` | 200 | 400 bad `X-Client-Id`, 404, 422 for a non-integer id |
| `PATCH` | `/calculations/{id}` | 200 with the updated calculation | 400 bad `X-Client-Id`, 404, 422 |
| `DELETE` | `/calculations/{id}` | 204, empty body | 400 bad `X-Client-Id`, 404, including when the calculation was already deleted |
| `GET` | `/health` (alias `/healthz`) | 200 `{"status": "ok"}` | |

Example:

```bash
curl -X POST http://127.0.0.1:8000/calculations \
  -H "Content-Type: application/json" \
  -d '{"operation": "multiply", "a": 6, "b": 7}'
# {"id":1,"operation":"multiply","a":6.0,"b":7.0,"result":42.0,"created_at":"...","updated_at":"..."}
```

### Who owns a calculation (optional `X-Client-Id` header)

The web app sends a random id (a UUID v4 it keeps in the browser) in the `X-Client-Id` header, and every
`/calculations` route only sees the rows saved with that id. **The header is optional**: with none (curl, Swagger,
the CI smoke steps) you use one shared `public` bucket, exactly as before.

- A header that is not a UUID v4 is answered with **400** `Invalid X-Client-Id header.` (upper or lower case is fine).
- Another owner's row answers **404**, the same as a missing row, so its existence is not revealed.
- This is not a login: the id is a secret the browser keeps. Whoever knows it can use those rows.
- **409** `Limit reached: up to 100 saved calculations. Delete some first.` when an owner already has
  `MAX_ROWS_PER_OWNER` rows (default 100). **503** `Storage limit reached.` when the table holds `MAX_ROWS_TOTAL` rows
  (default 10000). Both are checked on create only.
- An existing database is upgraded in place at start-up (`init_db` adds `owner_id`; old rows go to `public`).
- `API_DOCS=on|off` shows or hides `/docs`, `/redoc`, `/openapi.json`. Unset: hidden on Vercel, shown elsewhere.

### Schemas and validation

The schemas live in `app/models.py`.

- **`CalculationCreate`** (request body for `POST`)
  - `operation` must be `add`, `subtract`, `multiply` or `divide`.
  - `a` and `b` must be finite numbers.
  - Unknown fields are rejected, including `result`.
  - Dividing by zero, or a result that overflows to infinity, returns 422.
- **`CalculationUpdate`** (request body for `PATCH`)
  - Every field is optional, but at least one must be sent, and none may be `null`.
  - The update is merged with the stored record and checked again, so changing `b` to `0` on a division returns 422 and leaves the record unchanged.
  - `result` and `updated_at` are recomputed.
- **`CalculationPublic`** (every response): `id`, `operation`, `a`, `b`, `result`, `created_at`, `updated_at`.
- **`Calculation`**: the SQLModel table. It is never exposed directly.

## Layout

```
backend/
├── app/
│   ├── main.py     # FastAPI app factory, /calculations router, /health
│   ├── models.py   # SQLModel table and Pydantic Create/Update/Public schemas
│   └── db.py       # SQLite engine, table creation, per-request session
├── tests/
│   ├── conftest.py # temporary database and client fixtures
│   └── test_main.py
├── Dockerfile
├── pyproject.toml
└── uv.lock
```
