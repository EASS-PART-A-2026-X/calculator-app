# Autorun log — EX2 + EX3

Written by Claude Code while it runs unattended. Read top to bottom: status first, then the
decisions and the human to-do list, then the detailed action log.

## 1. Status

| Phase | Title | Status | Commit | Notes |
| --- | --- | --- | --- | --- |
| 0 | Close EX1 gaps | DONE | see git log | Docker Desktop had to be started manually |
| 1 | API client module | DONE | see git log |  |
| 2 | Saved calculations panel | DONE | see git log |  |
| 3 | Playwright UI tests | DONE | see git log |  |
| 4 | EX2 CI + docs (tag `ex2-complete`) | DONE | see git log |  |
| 5 | ai-service (Pydantic AI) | DONE | see git log |  |
| 6 | Backend ↔ AI integration | DONE | see git log |  |
| 7 | Frontend "Ask in words" | DONE | see git log |  |
| 8 | Docker Compose | DONE | see git log |  |
| 9 | Evals | DONE | see git log |  |
| 10 | Full CI | DONE | see git log |  |
| 11 | Runbook + clean clone + report (tag `ex3-complete`) | DONE | see git log | |

Status values: `TODO` · `IN PROGRESS` · `DONE` · `BLOCKED` · `PARTIAL` (done, with a logged gap)

## 2. Decision log
One entry per decision that wasn't spelled out in CLAUDE.md, or per deviation from the plan.

### D-01 · Phase 2 · Cross-field 422 errors shown under "Second number"
- **Context:** the backend rejects divide-by-zero with a model-level validator, so FastAPI's `loc` is just `["body"]` (no field).
- **Options:** A) change the backend to attach the error to `b` B) show it under the form generally C) show it under the second number in the UI
- **Chosen:** C (key `form` shown at `b`), without touching the backend.
- **Why:** the only cross-field rule is about `b`; keeps EX1 API unchanged.
- **Impact / follow-up:** `api.js` `parseFieldErrors`, `SavedCalculations.jsx`.

### D-02 · Phase 3 · e2e runs serially
- **Context:** e2e tests share one backend database and the CRUD test must end in the empty state.
- **Options:** A) a database per worker B) `workers: 1`, each test cleans up after itself
- **Chosen:** B. **Why:** simplest to explain; the suite takes ~27s anyway. **Impact:** `playwright.config.js`.

### D-03 · Phase 4 · Browser e2e returns to CI
- **Context:** an earlier commit removed e2e from CI; CLAUDE.md Phase 4 requires an `e2e` job.
- **Chosen:** add the job as specified, with 1 retry on CI and the report uploaded on failure.
- **Impact / follow-up:** first real run happens when you push; if it is flaky on GitHub runners, check the uploaded report.

### D-04 · Phase 6 · "AI could not understand the text" is a 422, not a 503
- **Context:** CLAUDE.md says any AI failure is 503, but "hello" is the user's input problem, not an outage.
- **Chosen:** AI-service 422 is passed through as 422 (message kept); outages, timeouts, 429/504/5xx stay 503.
- **Impact:** the Phase 7 UI shows the 422 message under the text box and reserves the "AI unavailable" text + Retry for 503.

### D-05 · Phase 7 · AskAi mounted inside SavedCalculations
- **Context:** after saving an AI answer the saved list must refresh.
- **Options:** A) mount both from `main.jsx` and sync with a window event B) render `AskAi` inside `SavedCalculations` and pass `onSaved={load}`
- **Chosen:** B. **Why:** one prop instead of a global event; easier to explain. **Impact:** `main.jsx` is unchanged in this phase.

### D-06 · Phase 8 · Separate timeout variable names
- **Context:** the ai-service (model timeout, 20 s) and the backend (HTTP timeout to the AI, 5 s) both used `AI_TIMEOUT_SECONDS`; one shared `.env` value would have changed both.
- **Chosen:** `AI_MODEL_TIMEOUT_SECONDS` (ai-service) and `AI_REQUEST_TIMEOUT_SECONDS` (backend).
- **Impact:** `.env.example`, `compose.yaml`, READMEs.

### D-07 · Phase 8 · Network is a normal bridge, not `internal: true`
- **Context:** CLAUDE.md asks for an "internal network". Docker does not publish host ports for networks marked `internal: true`, so 8501 would be unreachable.
- **Chosen:** one user-defined bridge network `internal` (service-to-service by name); only frontend (8501) and backend (127.0.0.1:8000) publish ports; ai-service publishes none.

### D-08 · Phase 9 · Evals run from `ai-service/`
- **Context:** the repo root has no Python project, so `uv run python evals/run_evals.py` there cannot import Pydantic AI.
- **Options:** A) add a root `pyproject.toml` B) run the script inside the ai-service environment
- **Chosen:** B (`cd ai-service; uv run python ../evals/run_evals.py`). **Why:** no new project to maintain; the script adds `ai-service` to `sys.path`.

<!-- Template:
### D-01 · Phase N · <short title>
- **Context:** what forced a choice
- **Options:** A) … B) … C) …
- **Chosen:** … 
- **Why:** …
- **Impact / follow-up:** files affected, anything the human should know
-->

## 3. Needs human
Things only the owner can do, or course requirements that couldn't be fully met.

- [ ] Review branch `autorun/ex2-ex3`, then push it and open a PR so GitHub Actions runs.
- [ ] **First real CI run.** The new `e2e` and `compose-integration` jobs have only been run locally (Windows, Docker Desktop). If a job fails on GitHub, check the uploaded `playwright-report` or the `docker compose logs` step.
- [ ] `CLAUDE.md` and `calculator-app.code-workspace` are untracked and were deliberately not committed. Commit `CLAUDE.md` yourself if you want the plan in the repo.
- [ ] Real AI model (optional): never exercised live (no key, by design). `AI_MODEL` / `AI_BASE_URL` code paths in `ai-service/app/agent.py` are untested against a real provider; they also need the `openai` extra installed in the image.
- [ ] Docker Desktop was stopped when the run began, so it was started from `C:\Program Files\Docker\Docker`; it is still running.
- [ ] Branch is local only; tags `ex2-complete` (after phase 4) and `ex3-complete` are local. Nothing was pushed.

## 4. Action log
Append-only, newest at the bottom. For each phase: steps taken, files changed, and verification
output (trimmed).

<!-- Template:
### Phase N — <title>  (started YYYY-MM-DD HH:MM)
- step … → result
- Files: …
- Verify:
  ```
  <trimmed real output>
  ```
- Result: DONE / BLOCKED (reason)
-->

### Phase 0 — Close EX1 gaps
- Added `/health` (kept `/healthz` as hidden alias) plus parametrized test; Python 3.14 in pyproject, `.python-version`, uv.lock, CI; multi-stage Dockerfile with HEALTHCHECK; README fixes (33 tests, /health, 3.14).
- Docker daemon was stopped; started Docker Desktop manually.
- Verify: `uv run pytest -q` → 33 passed · docker build ok · volume scenario (POST, `docker rm -f`, rerun, GET still returned the item) · `/health` → `{"status":"ok"}`. Test container, volume and image removed.
- Result: DONE

### Phase 1 — API client module
- Added `frontend/src/api.js` (5 CRUD functions, injectable fetch, 8s AbortController timeout, `ApiError` kinds network/validation/not_found/server, FastAPI 422 `detail[]` parsing) and `api.test.js` (12 tests). Vite `server.proxy` + `preview.proxy` for `/api` (strip prefix, `API_PROXY_TARGET`). `sw.js` returns early for `/api/`.
- Verify: `npm test` → 32 pass, 0 fail · `npm run build` → built OK.
- Result: DONE

### Phase 2 — Saved calculations panel (CRUD UI)
- Added `SavedCalculations.jsx` (list, skeleton loading, empty state, per-kind errors with `role="alert"` + Retry, create form with per-field 422 errors, PATCH with changed fields only, inline delete confirm, 404 handled by removing the row), `savedDraft.js` (+6 tests; sessionStorage draft cleared only after a successful save), CSS, and a 2-line mount in `main.jsx`.
- Found while verifying: the backend's divide-by-zero 422 has `loc: ["body"]` (model-level validator). `parseFieldErrors` maps it to key `form`, strips "Value error, ", and the UI shows it under the second number (D-01).
- Verify: `npm test` → 38 pass, 0 fail · `npm run build` ok · scripted headless-browser run against the real backend (Vite dev + uvicorn, temp DB): empty state ok; divide-by-zero 422 shown at field; create `10 ÷ 4 = 2.5`; edit b→5 gives `10 ÷ 5 = 2`; delete returns to empty; with all `/api` calls aborted: "server unreachable" alert + Retry, form kept 7 and 3; after unroute, Retry saves. Throwaway script, servers and temp DB removed.
- Result: DONE

### Phase 3 — Playwright UI tests
- `playwright.config.js` now starts the real backend (`e2e/start-backend.mjs`: fresh temp SQLite, uvicorn on :8010, waits on `/health`) and `vite preview` (build first, `API_PROXY_TARGET` → backend). `workers: 1` because all tests share one database (D-02).
- New `e2e/saved-calculations.spec.js`: full CRUD ending in the empty state (incl. 422 at field, reload persistence); abort `**/api/**` → alert + Retry, form values kept → unroute → Retry saves; list-load failure + Retry.
- Existing calculator tests: `listitem` locator scoped to `.history-list li` (the new panel adds list items).
- Verify: `npm run e2e` → 12 passed (desktop + mobile, 3 calculator + 3 saved each). No leftover listeners on :8010/:4173.
- Result: DONE

### Phase 4 — EX2 CI + docs
- `.github/workflows/ci.yml`: new `e2e` job (uv + Python 3.14, Node 22, `playwright install --with-deps chromium`, `npm run e2e`, uploads `playwright-report` on failure). README: EX2 section with run instructions, criteria → implementation/test table, one-minute demo.
- Note: commit b8bea3b had dropped browser e2e from CI (it was flaky in the smoke setup). The plan requires it back, so it is restored in its own job; see D-03.
- Verify: YAML loads (jobs: frontend, backend, e2e, container-integration) · backend `33 passed` · frontend `npm test` 38 pass · `npm run e2e` 12 passed. Tag `ex2-complete` created.
- Result: DONE

### Phase 5 — ai-service (Pydantic AI)
- New `ai-service/`: FastAPI `GET /health`, `POST /parse`; `app/agent.py` (Pydantic AI `Agent`, `output_type=ParsedCalculation`, tool `calculate_tool`, model from `AI_MODEL`/`AI_BASE_URL`); `app/offline.py` (default offline `FunctionModel` rule parser that first calls the tool, then returns the structured answer); error mapping 422 / 429 / 504 (+ 502 for other provider errors). Optional extra `openai` for real providers (not installed by default, not exercised live: no key/network by design).
- Pydantic AI 2.71 works on Python 3.14 with no workarounds.
- Verify: `uv run pytest -q` → 29 passed (happy paths, unparseable, timeout → 504, 429/504/502 mapping, TestModel structured output, tool call, default offline model) · `docker build` ok · container with no env vars: `curl /parse {"text":"what is 15% of 80"}` → `{"operation":"multiply","a":0.15,"b":80.0,"explanation":"15% of 80 = 0.15 × 80 = 12"}`; "hello" → 422; `id -u` = 10001; health = healthy. Container and image removed.
- Result: DONE

### Phase 6 — Backend ↔ ai-service integration
- New `backend/app/ai_client.py` (httpx sync client, `AI_SERVICE_URL` default `http://127.0.0.1:8001`, 5 s timeout, 1 retry with 0.2 s backoff on network errors and 500/502/503 only), `POST /ai/parse` in `main.py`, `AIParseRequest/Response` in `models.py`, `create_app(..., ai_client=)` for tests. httpx moved from dev to runtime dependencies (uv.lock updated).
- Mapping: AI down / timeout / 429 / 504 / 5xx → **503** `AI assistant unavailable: …`. AI 422 (text not understood) → passed through as 422 with the AI's message (D-04). CRUD never touches the AI client.
- Verify: `uv run pytest -q` → 45 passed (12 new in `tests/test_ai.py` with `httpx.MockTransport`: success, down, timeout, 429/504/500/502, retry-then-success, 5xx retried but 429 not, 422 passthrough, bad body, CRUD while AI down). Live check with real ai-service: `divide 144 by 12` → 200 structured; `hello` → 422; ai-service killed → 503, `GET /calculations` still 200.
- Result: DONE

### Phase 7 — Frontend "Ask in words"
- `AskAi.jsx` (input → `/api/ai/parse` → `a op b` + explanation → Save via the normal create; 503 shows "AI assistant unavailable, you can still save calculations manually." with the typed text kept and Retry; AI 422 shows the AI's message without Retry), `api.js` (`parseText`, `ApiError.status`, string-detail 422s keep their message) + 3 tests, CSS. It is rendered inside `SavedCalculations` (`<AskAi onSaved={load} />`) so the list refreshes after saving; `main.jsx` needed no further change (D-05).
- `playwright.config.js` now also starts the real ai-service on :8001. New `e2e/ask-ai.spec.js`: happy path through backend + ai-service, unreadable text, AI-down via `page.route` (+ manual save still works, then Retry succeeds).
- Verify: `npm test` 41 pass · `npm run build` ok · `npm run e2e` 18 passed (desktop + mobile).
- Result: DONE

### Phase 8 — Docker Compose
- New `compose.yaml` (3 services: `frontend` host 8501 → nginx-unprivileged :8080, `backend` 127.0.0.1:8000, `ai-service` no host port; user-defined network `internal`, named volume `calculato-data`, healthchecks on all three, `depends_on: service_healthy` frontend → backend → ai-service), `frontend/nginx.conf` (SPA fallback, `/api/` → `backend:8000` with the prefix stripped, resolved per request so the image also starts standalone, `sw.js` no-cache), `.env.example`, `.dockerignore`, root `Dockerfile` switched to `nginxinc/nginx-unprivileged:alpine` (port 80 → 8080; CI and `scripts/integration.ps1` updated), `.gitignore` gets `.env` and `*.db`.
- Env var rename to avoid a clash: ai-service `AI_MODEL_TIMEOUT_SECONDS`, backend `AI_REQUEST_TIMEOUT_SECONDS` (D-06). CI `e2e` job now also runs `uv sync` in `ai-service/`.
- Verify (run with project name `autorun-calculato`, no `.env`): `docker compose up --build --wait` → all 3 healthy (~38 s) · `curl localhost:8501` serves the UI, deep link falls back to index.html (200) · `/api/health` → `{"status":"ok"}` · POST/PATCH/GET via `:8501/api` ok · `/api/ai/parse` "divide 144 by 12" → structured answer · `id -u`: frontend 101, backend 10001, ai-service 10001 (all non-root) · `docker compose stop ai-service` → `/api/ai/parse` 503 `AI assistant unavailable: …`, POST still 201, list 200 · `down` then `up` → items 1 and 2 still there · `down -v --rmi local`; 0 autorun containers, volumes and images left. Standalone frontend image (no backend) also serves 200.
- Result: DONE

### Phase 9 — Evals
- New `evals/dataset.jsonl` (28 cases: basic, percent, symbols, tricky, hard, invalid; invalid cases expect a refusal), `evals/run_evals.py` (runs the real agent with the model from the environment, per-case PASS/FAIL, accuracy per category, latency, writes `results.md`), `evals/README.md`, generated `evals/results.md`.
- Run command: `cd ai-service; uv run python ../evals/run_evals.py` (needs the ai-service environment; the plan's bare `uv run python evals/run_evals.py` has no Pydantic AI installed at the repo root, D-08).
- Verify: script ran and wrote results. **Accuracy 26/28 = 92.9%** with the offline model. The two failures are the deliberate "hard" cases: `half of 10` and `what is fifteen plus five` (refused as unparseable). All 4 invalid cases were correctly refused.
- Result: DONE

### Phase 10 — CI for the full product
- `ruff` (`E,F,I,UP,B`, line length 120) added to the dev group of `backend` and `ai-service`; 6 auto-fixes applied in backend (quoted self-type annotations, import order). `.github/workflows/ci.yml` rewritten: jobs `lint` (matrix backend/ai-service: `ruff check` + `ruff format --check`), `frontend`, `backend`, `ai-service` (pytest + offline evals run), `e2e` (all 3 services, uploads report on failure), `compose-integration` (replaces the old per-image smoke job: `docker compose up --build --wait`, UI, `/api/health`, CRUD, AI parse, AI stopped → 503 with CRUD still working, `down -v` in an `if: always()` step, logs on failure). Triggers: push (all branches) + pull_request; `permissions: contents: read`.
- Verify: YAML loads, jobs = lint, frontend, backend, ai-service, e2e, compose-integration; triggers push + pull_request. Locally ran the same commands: backend and ai-service `uv sync --frozen`, `ruff check`, `ruff format --check`, `pytest` (45 and 29 passed) · evals 26/28 · frontend `npm test` 41 pass, `npm run build` ok, `npm run e2e` 18 passed · the compose smoke step extracted from the workflow and run verbatim against a local stack (project `autorun-calculato`) exited 0, then `down -v --rmi local`.
- Not run: the workflow itself on GitHub (no pushing allowed); `yaml-lint` via `npx --yes` was skipped, a Python YAML load was used instead (the sandbox denied the package download).
- Result: DONE

### Phase 11 — Runbook, clean-clone check, final report
- README: architecture diagram (mermaid), Runbook (clone, `docker compose up --build --wait`, open :8501, no keys), troubleshooting table, how to test and run evals, EX3 requirements → evidence table, updated AI-Use Note and check counts. `scripts/validate.ps1` now also runs the ai-service tests.
- Clean-clone rehearsal: `git clone --branch autorun/ex2-ex3` into a temp dir (no `.env`), project `autorun-clone`, `docker compose up --build --wait` → all 3 healthy; the same smoke steps CI runs (UI, `/api/health`, CRUD create/patch/get, AI parse, `stop ai-service` → `/api/ai/parse` 503 and CRUD still works, delete) exited 0; `docker compose down -v --rmi local`; temp dir deleted; 0 autorun containers, volumes, images, networks left.
- Result: DONE

## 5. Final report

**Delivered:** all 12 phases DONE, 0 BLOCKED. Branch `autorun/ex2-ex3`, tags `ex2-complete` (phase 4) and `ex3-complete` (phase 11), one commit per phase (plus a README commit inside phase 11). Nothing pushed, `main` untouched.

**Test counts (all run locally at the end):** backend 45 · ai-service 29 · frontend unit 41 · Playwright e2e 18 (desktop + mobile) · ruff clean in both Python projects · evals 26/28 = 92.9% (offline model) · Compose smoke script exit 0 on both the working tree and a clean clone.

| Requirement | Evidence |
| --- | --- |
| EX1 gaps: `/health`, Python 3.14, multi-stage Dockerfile, volume persistence | phase 0; volume scenario verified in Docker |
| EX2: API client, error kinds, timeout, same-origin `/api` | `frontend/src/api.js`, `api.test.js` (15 tests), Vite + nginx proxy |
| EX2: CRUD UI with Loading / Empty / Error states, per-field 422, draft kept | `SavedCalculations.jsx`, `savedDraft.js`, e2e `saved-calculations.spec.js` |
| EX3: Pydantic AI agent, tool, structured output, offline default | `ai-service/` (29 tests), no key needed |
| EX3: backend → ai-service with timeout/retry, 503 mapping, CRUD independent | `backend/app/ai_client.py`, `tests/test_ai.py` (12 tests) |
| EX3: "Ask in words" UI incl. AI-down behaviour | `AskAi.jsx`, e2e `ask-ai.spec.js` |
| EX3: 3 containers, non-root, healthchecks, volume, no secrets | `compose.yaml`; uids 101 / 10001 / 10001; verified with `docker compose up --build --wait` |
| EX3: evals with real numbers | `evals/results.md` |
| EX3: CI for the full product | `.github/workflows/ci.yml` (6 jobs; not yet run on GitHub) |

**Known gaps and deviations:** see Decisions D-01 to D-08 and "Needs human" above. In short: the AI 422 is passed through instead of becoming a 503 (D-04); the Compose network is not `internal: true` because that blocks published ports (D-07); the offline model does not understand number words or "half of" (visible in the evals); the CI e2e job was removed by an earlier commit and is restored here (D-03); the optional real-model path is untested.

**One-minute demo:**
1. `docker compose up --build --wait`, open http://localhost:8501.
2. In "Ask in words" type `what is 15% of 80`, press Ask: `0.15 × 80`, explanation `= 12`. Press Save: the row appears in Saved calculations.
3. Edit it (change the second number), delete it with the inline confirmation.
4. `docker compose stop ai-service`: ask again, see "AI assistant unavailable, you can still save calculations manually", your text is kept; save a calculation manually, it still works.
5. `docker compose down`, `docker compose up --wait`: the data is still there. `docker compose down -v` wipes it.


---

# Run 2 — Free cloud deployment

Branch `autorun/deploy` (from `autorun/ex2-ex3`). Phases 12–16.

## R2.1 Status

| Phase | Title | Status | Commit | Notes |
| --- | --- | --- | --- | --- |
| 12 | Mirror to personal repo | DONE | see git log | actionlint not installed, skipped |
| 13 | Backend: Postgres + Vercel + token | DONE | see git log | |
| 14 | AI service: Groq + token + Vercel | DONE | see git log | |
| 15 | Frontend: Vercel + PostHog | DONE | see git log | |
| 16 | Docs, regression, report (tag `deploy-ready`) | DONE | see git log | |

## R2.2 Decision log
(numbering continues at D-09)

### D-09 · Phase 13 · Vercel entrypoint by auto-detection
- **Context:** Vercel must find the FastAPI `app` in `backend/app/main.py`.
- **Options:** A) `[tool.vercel] entrypoint` in pyproject B) rely on Vercel's FastAPI auto-detection (it looks for `app` in `app/main.py`, `main.py`, `index.py`, ...)
- **Chosen:** B; `backend/vercel.json` only sets `regions: ["fra1"]`.
- **Why:** no network docs check was possible offline and the file already matches the conventional layout; fewer settings to explain.
- **Impact:** if the first Vercel build says "no entrypoint found", add `backend/index.py` with `from app.main import app` (listed under Needs human).

### D-10 · Phase 14 · Groq default model and no silent fallback
- **Context:** need a Groq model with tool calling; and what happens when Groq fails.
- **Options:** A) `llama-3.3-70b-versatile` B) `openai/gpt-oss-20b` C) `openai/gpt-oss-120b`. For failures: fall back to the offline model, or return the error.
- **Chosen:** B as default (listed in Pydantic AI's `ProductionGroqModelNames`, tool calling supported, light on the free-tier limits); `GROQ_MODEL` overrides. Errors are returned (429/504/502), never replaced by the offline model.
- **Why:** a silent fallback would make a live demo look like the LLM answered when a rule parser did, and would hide rate limits from the evals. The backend already turns any AI failure into 503, so CRUD is unaffected.
- **Impact:** `ai-service/app/agent.py`, `main.py` (also added `ModelAPIError` -> 502 so an unreachable provider is not a raw 500).

### D-11 · Phase 15 · PostHog loaded lazily; key and host passed as arguments
- **Context:** `analytics.js` must be unit-testable with `node --test`, where `import.meta.env` does not exist, and must cost nothing without a key.
- **Chosen:** `initAnalytics(key, host, loader)` is called from `main.jsx` with the Vite env values; `posthog-js` is a dynamic `import()`, so it is only fetched when a key is set (separate chunk). `track()` is a no-op until init finished.
- **Impact:** the PostHog chunk (389 kB) exists in `dist/` but is never requested without a key.

## R2.3 Needs human
- [ ] Review branch `autorun/deploy`; nothing was pushed. Tag `deploy-ready` is local.
- [ ] Follow `docs/DEPLOYMENT.md`: MIRROR_TOKEN secret, Supabase pooler URL, 3 Vercel projects with env vars, Groq key, PostHog key. No cloud step was run or could be tested here.
- [ ] Untested against real services: Postgres (only URL/engine logic and the psycopg import), Groq (only model selection), PostHog (fake client), Vercel build/entrypoint, the mirror push itself.
- [ ] The backend URL `https://oriko9-calc-api.vercel.app` appears in ONE place: `frontend/vercel.json` (rewrite destination). If Vercel gives the API project a different URL, change it there.
- [ ] Vercel entrypoint is by auto-detection (D-09). If the first build cannot find the app, add a one-line `index.py` re-exporting `app`.

## R2.4 Action log
- Created branch `autorun/deploy` from `autorun/ex2-ex3`. Phase definitions read from CLAUDE.md "RUN 2".

### Phase 12
- Added `.github/workflows/mirror.yml`, `docs/DEPLOYMENT.md` (section 1).
- YAML loads (python yaml). `actionlint` not installed: skipped.
- Skip-path reasoning: with no secret, `env.MIRROR_TOKEN` is `''`; the notice step runs, checkout and push steps are skipped by their `if`, the job ends green. The token only appears in an env var and the push URL (GitHub masks secrets in logs); nothing echoes it. `MIRROR_REPO` falls back to `Oriko9/calculator-app` via `vars.MIRROR_REPO || '...'`.

### Phase 13
- `backend/app/db.py`: `normalize_url`, Postgres branch (NullPool, pool_pre_ping, prepare_threshold=None), SQLite unchanged, other schemes raise.
- `backend/app/ai_client.py`: header `X-Internal-Token` when `AI_SERVICE_TOKEN` set.
- `uv add "psycopg[binary]>=3.2"` (psycopg 3.3.9), uv.lock updated. `backend/vercel.json` (region fra1).
- Tests: `tests/test_db.py` (6), 2 token tests in `test_ai.py`.
- Result: `55 passed`; `ruff check` all passed; `ruff format --check` 11 files formatted; `docker build backend` ok and `import psycopg` + `make_engine('postgres://...')` inside the image prints `psycopg`. compose.yaml still sets `DATABASE_URL: sqlite:////app/data/calculato.db`.

### Phase 14
- `pydantic-ai-slim[groq]` added (groq 1.7.0), re-locked. `model_from_env`: AI_MODEL > GROQ_API_KEY > offline. `/parse` token check (`secrets.compare_digest`, 401), `/health` open. `ai-service/vercel.json` (fra1; entrypoint by auto-detection, see D-09). `.env.example` and `evals/README.md` documented.
- Result: ai-service `36 passed` (+7); ruff check and format clean; evals `Accuracy: 26/28 = 92.9%` offline (results.md restored to avoid a latency-only diff); `docker build ai-service` ok, and in the image `GROQ_API_KEY=x` yields `GroqModel`.

### Phase 15
- `npm install posthog-js`. New `frontend/src/analytics.js` (+ `analytics.test.js`, 3 tests), events wired in `SavedCalculations.jsx`, `AskAi.jsx` (`ai_parse_failed` sends only `{kind}`), `api.js` (`api_unreachable`), `main.jsx` init. `sw.js`: comment/guard that cross-origin (PostHog) is never intercepted. `frontend/vercel.json`: `/api/:path*` rewrite, SPA fallback, `no-cache` for `/sw.js`.
- Result: `npm test` 44 pass / 0 fail; `npm run build` ok; `npm run e2e` (no key) `18 passed`.

### Phase 16
- `docs/DEPLOYMENT.md` sections 2-6, README "Live deployment" section with mermaid diagram.
- Regression: backend `55 passed`, ai-service `36 passed`, ruff check + format clean in both, frontend `44 pass`, build ok, e2e `18 passed` (phase 15). Clean clone of `autorun/deploy` in a temp dir: `docker compose up --build --wait` all three Healthy with no keys; the CI smoke step (extracted from `ci.yml`) ran every stage (UI, health, CRUD, AI parse, AI down), then `docker compose down -v`. Clone and `calculato-*` images removed. (Exit code of the smoke script was piped through `tail`, so success is judged by every stage printing with no curl error.)

## R2.5 Final report

**Delivered:** phases 12-16 DONE, 0 BLOCKED, branch `autorun/deploy`, one commit per phase (plus a docs commit in 16), tag `deploy-ready`. Nothing pushed, `main` untouched.

| Area | Result |
| --- | --- |
| Mirror | `.github/workflows/mirror.yml`: skips with a notice when `MIRROR_TOKEN` is unset |
| Backend | SQLite or Postgres via `DATABASE_URL`; NullPool, pre-ping, `prepare_threshold=None`; sends `X-Internal-Token` |
| AI service | Groq when `GROQ_API_KEY` set (default `openai/gpt-oss-20b`), token check on `/parse`, offline default; evals still 26/28 offline |
| Frontend | `vercel.json` (rewrite, SPA fallback, sw no-cache), PostHog no-op without a key |
| Course rule | Compose still runs from a clean clone with no keys, SQLite and offline model |

**Gaps:** see Needs human. Vercel entrypoint by auto-detection (D-09). Cloud pieces were never exercised live.

# Run 3 — Redesign + X-ray

## R3.1 Status

| Phase | Status |
| --- | --- |
| 17 | DONE |
| 18 | DONE |
| 19 | DONE |
| 20 | DONE |
| 21 | DONE |
| 22 | DONE |
| 23 | DONE |
| 24 | DONE |

## R3.2 Decision log
- D-12: Branch `autorun/redesign` created from `origin/main` (`1eed6fd`, which already contains the keyboard fix PR #42), not from `fix/keyboard-focus`. Upstream tracking removed so a plain `git push` cannot target `main`.
- D-13: Run 3 runs one phase per owner "go" (global workflow rule), not unattended.
- D-14: User said "go till the end": phases 18–24 run without pausing (overrides D-13 for this run).
- D-15: Light theme removed (spec is dark-only; light theme is out of scope). Fonts loaded by `<link>` in index.html instead of CSS `@import`.
- D-16: Old token names kept as aliases of the new tokens in phase 18; removed when the stylesheet is rewritten in phase 19.
- D-17: Calculator logic moved to `Calculator.jsx`; history and preferences state stay in `App` (shared with the sidebar). `App` only composes regions.
- D-18: Backend status uses a new `checkHealth()` in `api.js` that is NOT built on `request()`, so a failed poll does not fire `api_unreachable`. AI status = outcome of the last Ask (422 counts as online); no extra AI calls.
- D-19: The chat saves bump a `refreshKey` so `SavedCalculations` reloads (instead of AskAi living inside it).
- D-20: Old status line (`status-message`) kept inside the calculator card (it carries i18n and offline state); old per-card header and status dot removed, the top bar pill replaces them. Legacy token aliases removed (D-16 done).
- D-21: Chat panel = `AskAi.jsx` (state, composer) + `Message.jsx` (`UserMessage`, `BotMessage`). 422 bubbles also get `role="alert"` (the existing e2e test requires it) but no Retry. Old error bubbles are dropped when a new attempt starts, so there is at most one alert. Messages are in memory only. "Edit numbers" goes through `App` (`prefill`) to the create form.
- D-22: Network error text in the Saved panel is now "Can't reach the server. Your input is kept." (spec); the two e2e assertions that matched "Server unreachable" were updated in the same phase. The chat's own network message is unchanged.
- D-23: X-ray store records requests/states/events always (small bounded lists, so switching on shows what just happened); only subscribing and rendering are gated by the toggle. `App` reads the flag with `useSyncExternalStore(subscribe, isOn)`, so it re-renders only when the flag flips.
- D-24: The outline tag text comes from `useXrayState`, which returns the same `Component · state` string it reported to the store (so tag and panel never disagree). Health polling is not logged in X-ray (D-18).
- D-25: `npm test` script now also matches `src/xray/*.test.js`.
- D-26: Responsive/accessibility checks are automated in `e2e/responsive.spec.js` (no horizontal overflow at 390/768/1280 with X-ray on and off; every button/select/input/summary >= 44px at 390 px; checkboxes are exempt because their 44px label is the target). Screenshots only with `SCREENSHOTS=1`.
- D-27: White text on the danger red is about 3.5:1, so danger buttons use the dark `--deep` text instead.

## R3.4 Action log

### Phase 17
- `git fetch`; switched to new `autorun/redesign` from `origin/main` carrying the uncommitted README change; no conflicts, no stash needed.
- `.gitignore`: added `.claude/` and `*.code-workspace`. Committed README, AGENTS.md, CLAUDE.md, docs/AUTORUN_PLAN.md, log.

### Phase 18
- `styles.css`: new tokens (canvas, surface, raised, hover, deep, line, text, text-2, muted, accent, accent-text, success, warning, danger) and font tokens (Inter, JetBrains Mono); legacy names aliased; light theme block and background glow removed; hard-coded pinks replaced by `--danger`.
- `index.html`: Google Fonts link (Inter, JetBrains Mono, system fallbacks), theme-color `#0f1115`.
- Result: `npm test` 44 pass; `npm run build` ok; `npm run e2e` 20 passed (desktop + mobile).

### Phase 19
- New `src/layout/` (`Rail`, `Sidebar`, `TopBar`, `ServiceStatus`, `useHealth`), `src/Calculator.jsx`; `main.jsx` now composes regions; `SavedCalculations` in the sidebar (logic unchanged apart from `refreshKey`); `AskAi` in Main (old form, restyled next phase). Grid layout: 4 regions >=1024, rail + stacked 768-1023, bottom tab bar <768. Stylesheet rewritten on the new tokens.
- Result: `npm test` 45 pass; build ok; `npm run e2e` 20 passed unchanged (desktop + mobile).

### Phase 20
- Chat-style Ask the bot per spec (bubbles, BOT pill, Save / Edit numbers, 422 warning, 503 alert + Retry, text kept on failure, auto-scroll).
- New e2e `Edit numbers copies the bot's reading into the create form`.
- Result: `npm test` 45 pass; build ok; `npm run e2e` ask-ai 10 passed (all 20 earlier tests still pass: full run 20 passed before the new test).

### Phase 21
- `SavedCalculations.jsx`: error banners moved to the top of the panel (`role="alert"`, danger tint, Retry); loading = 4 skeleton rows of varying width, `aria-busy`, actions disabled; empty state = icon tile, title, help line, button. Reduced motion: the global rule removes the pulse.
- e2e: 2 assertions updated (D-22); new test for the loading state.
- Result: `npm test` 45 pass; `npm run e2e` 22 passed before the new test, saved-calculations spec 8 passed after it.

### Phase 22
- New `src/xray/` (`xrayStore.js`, `useXrayState.js`, `XrayPanel.jsx`); `api.js` logs every request (status, `ERR`, `TIMEOUT`, ms); `analytics.js` `track()` also calls `logEvent`; hooks in Calculator (idle/typing/error), History (n items), SavedCalculations (loading/ready/empty/error), AskAi (ready/asking/error); Rail toggle `X-ray mode` (`aria-pressed`); dashed success outlines + mono tags; inspector column with sections Components and state / Network / Analytics events and the 503 tip.
- Tests: `xrayStore.test.js` (5), +1 in `api.test.js`, +1 in `analytics.test.js`; e2e `xray.spec.js` (toggle, `POST /api/calculations 201`, off hides it; AI 503 visible).
- Result: `npm test` 52 pass; build ok; `npm run e2e` 28 passed (desktop + mobile).

### Phase 23
- Screenshots `docs/screenshots/redesign-390.png`, `-768.png`, `-1280.png`, `-xray.png` (viewed: layout stacks as specced, rail becomes bottom bar on 390).
- Fixes: min-height 44px for controls on phones/touch screens; X-ray tags no longer overlap sidebar titles; danger buttons use dark text (D-27). Global `:focus-visible` ring (accent-text) on every control. Muted text `#9aa0ac` on surface `#16181d` is above 4.5:1.
- Result: `npm run e2e` 32 passed (desktop + mobile; includes the 3 overflow tests and the touch-target test).

### Phase 24
- README: new "The app" screenshot (old `docs/screenshot.png` removed) and "Design and X-ray mode" section with the 503 demo; layout row updated. AGENTS.md: status, repo layout, new gotchas. CLAUDE.md: Run 3 marked complete.
- Regression: backend `55 passed`, ruff check + format clean; ai-service `36 passed`, ruff check + format clean; frontend `npm test` 52 pass, build ok, `npm run e2e` 32 passed (desktop + mobile). Clean clone of `autorun/redesign` in a temp dir: `docker compose up --build --wait` all three Healthy with no keys; smoke steps from `ci.yml` (UI, health, create, update, AI parse, AI down gives 503, delete, empty list) all passed; `docker compose down -v`, clone and `calculato-*` images removed. Evals not re-run (ai-service untouched).

## R3.5 Final report

**Delivered:** phases 17-24 DONE, 0 BLOCKED, branch `autorun/redesign`, one commit per phase, local tag `redesign-ready`. Nothing pushed, `main` untouched.

| Area | Result |
| --- | --- |
| Design | New tokens, Inter + JetBrains Mono, rail / sidebar / main / inspector grid, mobile bottom tab bar |
| Ask the bot | Chat bubbles, Save / Edit numbers, 422 warning, 503 alert + Retry, text kept |
| States | 4-row skeleton, empty tile, top error banner with Retry |
| X-ray | Store + hook + inspector: component state, network log, analytics events; zero render cost when off |
| Tests | frontend unit 44 -> 52, e2e 20 -> 32 (X-ray, loading, Edit numbers, overflow, touch targets) |
| Course rule | Compose from a clean clone still works with no keys; backend and ai-service untouched |

**Needs human:** push `autorun/redesign`, open the PR, wait for CI green, merge with "Create a merge commit" (the mirror then redeploys Vercel). Look at the live page once: Google Fonts and the `/api/health` rewrite on Vercel were never exercised live. Two e2e assertions changed text (D-22). Updating the old screenshot reference in the Discord/course posts is up to you.

## R3.6 Follow-up: four UI fixes (after the final report)
- Rail and sidebar: both are now grid items that stretch to the full page height. The rail keeps its icons in a sticky inner column (`.rail-inner`, small JSX wrapper). The sidebar is no longer sticky and scrolling on its own: it grows with the page, so its background reaches the bottom and the Status card (`margin-top: auto`) is never cut off. The X-ray inspector got the same treatment (min-height 100vh, no sticky). Mobile bottom bar keeps working through `.rail-inner`.
- Sidebar heading: "History" on one line (`white-space: nowrap`) with "this browser" as a muted second line, next to the count and Clear.
- X-ray tag: "1 item" / "n items".
- Calculator: the hint inside the display is empty when there is no expression (the status line keeps "Ready to calculate"). Note: with an expression typed, the hint still reads "Ready to calculate", as before; say so if that should go too.
- New e2e: rail and sidebar height equals page height at 1280x500 and the Status card can be scrolled fully into view, History heading is one line; singular tag; no hint in an empty display.
- Result: `npm test` 52 pass; build ok; `npm run e2e` 37 passed (desktop + mobile).


# Run 4 — Security hardening

## R4.1 Status

| Phase | Status |
| --- | --- |
| 25 | DONE |
| 26 | DONE |
| 27 | DONE |
| 28 | DONE |
| 29 | DONE |
| 30 | DONE |
| 31 | DONE |

## R4.2 Decision log

### D-28 · Phase 26 · Reading `API_DOCS`
- Context: the plan says `API_DOCS` is `on` | `off`, unset means "off on Vercel, on elsewhere"; it does not say what a typo does.
- Options: raise at start-up; treat a typo as "off" (safe); treat a typo as unset.
- Choice: `docs_enabled()` in `backend/app/main.py` ignores case and spaces; any value other than `on`/`off` is treated as unset (falls back to the `VERCEL` rule).
- Why: a typo must never stop the app from starting (the grader runs it with no env at all), and on Vercel the fallback is already the safe "off".
- To change later: edit `docs_enabled()`; tests `test_docs_*` in `backend/tests/test_main.py`.

### D-29 · Phase 28 · Strict client id, cap order, broken cap values
- Context: the plan says the header must be "a UUID v4 (any case)"; `uuid.UUID()` alone also accepts `{...}`, `urn:uuid:...` and 32 hex characters without hyphens. It does not say what happens when `MAX_ROWS_*` is not a number, or which cap is checked first.
- Options: accept every form `uuid.UUID` parses; accept only the plain 36-character form; for caps, raise at start-up or fall back.
- Choice: `get_owner` in `backend/app/main.py` accepts only `str(UUID) == header.lower()` with version 4 (so the stored owner is always the one canonical form). `check_row_caps` checks the per-owner cap first (409, the message the user can act on), then the total cap (503). `limit_from_env` falls back to the default for a missing or non-numeric value.
- Why: one spelling per owner means the same browser can never end up as two owners; a typo in an env var must not take the API down.
- To change later: `get_owner`, `limit_from_env`; tests in `backend/tests/test_ownership.py`.

### D-30 · Phase 28 · Upgrade only when the column is missing
- Context: the plan says to run `ADD COLUMN IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS` in `init_db`. On Postgres even a no-op `ALTER TABLE` takes a table lock, and `init_db` runs on every serverless cold start.
- Options: run the statements on every start (as the plan says); inspect the columns first on both databases and return early when `owner_id` exists.
- Choice: `upgrade_schema` in `backend/app/db.py` inspects first (both dialects). Only when `owner_id` is missing it runs the ALTER (with `IF NOT EXISTS` on Postgres, so two simultaneous cold starts are safe) and the index in one transaction. New databases get column and index from `create_all`.
- Why: no lock on a normal cold start; the plan's guarantees (idempotent, safe in parallel) still hold.
- To change later: `upgrade_schema`; tests `test_the_upgrade_*` and `test_an_old_database_*`.

### D-31 · Phase 28 · Known limit of the row caps
- Context: the caps are counted and then the row is inserted in separate statements.
- Choice: left as is (no lock, no unique constraint). Two parallel creates at the cap can exceed it by one or two rows.
- Why: the caps protect the free quota, not an exact count; a transaction-level lock would be hard to explain and is not needed for that.
- To change later: wrap the check and the insert in one serializable transaction.

### D-32 · Phase 29 · Client id details
- Context: the plan describes `getClientId(storage)` but leaves a few details open.
- Choice: `frontend/src/clientId.js` takes the storage and `crypto` as parameters (tests pass fakes). A stored value that is a valid v4 is returned in lower case and not rewritten. Any failure of `getItem`/`setItem`/`crypto` falls into one `catch` that keeps a single in-memory id for the page. `request()` always builds a headers object (`X-Client-Id`, plus `Content-Type` when there is a body); `checkHealth` is untouched and sends no id.
- Why: one `try/catch` is easy to explain; the backend lower-cases the header anyway, so a stored upper-case id still maps to the same owner.
- To change later: `getClientId`; tests in `clientId.test.js` and the "every /api call sends..." test in `api.test.js`.

### D-33 · Phase 29 · Help line is plain English, no i18n key
- Context: the plan says the help line is "translated the same way as the other UI strings". The Saved panel (title, form, empty state, buttons) is hard-coded English and has no i18n keys; only the calculator display and its status line go through `i18n.js`.
- Choice: *Deviation:* the line "Saved calculations belong to this browser." is a plain string in `SavedCalculations.jsx` (class `side-note`, in `styles.css`), like its neighbours.
- Why: a key only for this line would be the single translated string in a panel that has none.
- To change later: move all Saved-panel strings to `i18n.js` in one step.

### D-34 · Phase 30 · nginx headers live in one include file
- Context: decision 7 warns that a `location` with its own `add_header` (here `/sw.js`) drops the server-level ones, and says "repeat them there or use an `include` file; log the choice".
- Options: repeat the five lines (one is a 500-character CSP) inside `/sw.js`; one include file used twice.
- Choice: new `frontend/nginx-security-headers.conf`, copied by the root `Dockerfile` to `/etc/nginx/security-headers.conf`, included at server level and inside `location = /sw.js`. Every header has `always`, so error pages (404, 502) carry them too. `frontend/vercel.json` gets the same five headers for `/(.*)` (its JSON was re-indented by the script that edited it; the old rewrites and the `/sw.js` Cache-Control entry are unchanged).
- Why: the CSP is written once per host instead of twice; the Dockerfile needs one extra `COPY` line.
- To change later: edit the include file and `vercel.json` together (the same set must stay in both).

## R4.3 Needs human
1. The Publish step ran at the end of this run (see `### Published` below). If it stopped on a red check or a missing `gh`, finish what it says.
2. ~~Set `AI_SERVICE_TOKEN`~~ **DONE 2026-12-17** (finding F3; the owner set it in both Vercel projects; direct `/parse` answers 401, Ask the bot works via the backend; reported by the owner, recorded in a docs-only follow-up). Rotation order: `docs/SECURITY.md` section 6.
3. **DONE 2026-12-17** (reviewing agent; details in FIX-10 in `docs/FIXES.md`). ~~Live check with the reviewing agent~~ (list in `docs/SECURITY.md` section 4): `/docs` 404 on both API hosts, the headers on the web app, a console free of CSP report-only messages **with PostHog loaded** (Compose has no PostHog key, so its two hosts in the CSP are untested), two browsers isolated, AI parse still works, PostHog events still arrive.
4. **DONE** (FIX-10, fixes batch 4). ~~Then a tiny follow-up branch switches~~ `Content-Security-Policy-Report-Only` to `Content-Security-Policy` in `frontend/vercel.json` and `frontend/nginx-security-headers.conf`.
5. Rows saved before Run 4 are in the shared `public` bucket: the live site's browsers will not see them (they see only their own id). That is expected; they can be deleted in the Supabase dashboard if wanted.

## R4.4 Action log

### Phase 25
- `git fetch origin`. Preconditions: `origin/autorun/redesign` is contained in `origin/main` (Run 3 merged); `docs/FIXES.md` on `origin/main` shows FIX-01 to FIX-04 as DONE (batch 1). Both met.
- `git switch -c security/hardening origin/main` (at `629da17`, PR #47) carrying the uncommitted `AGENTS.md` / `CLAUDE.md` edits (autonomy rule "don't stop between tasks"); no conflicts, no stash needed.
- Committed those docs plus this log skeleton as `docs: Run 4 plan (security hardening)`.

### Phase 26
- `backend/app/main.py`: `docs_enabled()` and a `docs: bool | None` parameter on `create_app` (decision 4, D-28); `docs_url`/`redoc_url`/`openapi_url` are `None` when off. The AI 503 detail is now exactly `AI assistant unavailable. Try again later.`; the real reason goes to `logger.warning` (decision 5). The 422 path is unchanged.
- Tests: `test_main.py` +5 (docs on by default; off with `API_DOCS=off`; off with `VERCEL=1`; `API_DOCS=on` beats `VERCEL=1`; `docs=` argument beats env), `test_ai.py` +1 (fixed 503 text, no upstream status or message in the body). The existing `test_ai_down_gives_503` assertion (`"AI assistant unavailable" in detail`) passes unchanged.
- `cd backend; uv run pytest -q` → 61 passed (was 55); `uv run ruff check .` clean; `uv run ruff format --check .` 12 files formatted.

### Phase 27
- `ai-service/app/main.py`: same `docs_enabled()` and `docs` parameter as the backend (D-28 applies, copied on purpose, no shared package).
- `ai-service/app/schemas.py`: `a`, `b` use `Field(allow_inf_nan=False)`; `explanation` has `max_length=300`. A model answer that breaks them fails output validation, the agent retries once, then `UnexpectedModelBehavior` maps to the existing 422 "The model did not return a usable calculation." (no new code path).
- Tests in `test_parse.py` +9: docs on by default / off with `API_DOCS=off` / off on `VERCEL` / `API_DOCS=on` wins; NaN, +inf, -inf and a 301-character explanation → 422 (not 500); exactly 300 characters → 200. The internal-token tests pass unchanged.
- `cd ai-service; uv run pytest -q` → 45 passed (was 36); ruff check clean; ruff format check clean; `uv run python ../evals/run_evals.py` → 26/28 = 92.9% (same as before). `evals/results.md` was rewritten with only a new date and latencies, so it was reverted (not part of the change).

### Phase 28
- `backend/app/models.py`: `Calculation.owner_id` (`max_length=36`, indexed), only on the table; not in any request or response model.
- `backend/app/db.py`: `upgrade_schema` called by `init_db` (D-30). `backend/app/main.py`: `get_owner` (D-29), `OwnerDep` on all five `/calculations` routes, `get_or_404(session, id, owner)`, `check_row_caps` (D-29, D-31). `/ai/parse` and `/health` unchanged.
- `backend/README.md`: API table with the new 400/409/503 codes and a section on the optional header, caps, upgrade and `API_DOCS`.
- New `backend/tests/test_ownership.py` (20 tests): isolation on list/get/patch/delete, owner can use own rows, no `owner_id` in responses, `owner_id` in a body is 422, public bucket both ways, `public` cannot be claimed, six invalid ids × five routes → 400, uppercase v4 = same owner, per-owner cap 409 and room after delete, total cap 503, broken cap value, update/delete not capped, upgrade of an old SQLite file, index and double `init_db`, new database.
- CI smoke steps in `ci.yml` and `scripts/*.ps1` send no header (public bucket): read, no change needed.
- `cd backend; uv run pytest -q` → 81 passed (was 61); `uv run ruff check .` clean; `uv run ruff format --check .` 13 files formatted.

### Phase 29
- New `frontend/src/clientId.js` (D-32): `getClientId`, `createClientId` (randomUUID, else a v4 built from `getRandomValues`), `isClientId`. `api.js` `request()` sends `X-Client-Id` on every call. `analytics.js` adds `mask_all_text`, `mask_all_element_attributes`, `disable_session_recording`, `persistence: "localStorage"`; autocapture and pageview stay on; the client id is never passed to PostHog. `SavedCalculations.jsx`: help line under the title (D-33), CSS `.side-note`; no accessible names changed.
- Unit tests: new `clientId.test.js` (7: stable and valid, stored id kept, junk replaced, storage throws or missing, `getRandomValues` fallback incl. fixed bytes, `randomUUID` used, real crypto differs), `api.test.js` +2 (header on GET, GET-by-id, POST, PATCH, DELETE and AI parse; `checkHealth` sends none), `analytics.test.js` +1 (privacy options).
- e2e: new `privacy.spec.js` (context A saves, fresh context B sees `No saved calculations yet.`, A keeps its row after reload; help line visible). No existing e2e seeds rows through the API, and every test gets a fresh context (new id, empty list), so no existing assertion changed.
- `npm test` → 64 passed (was 54); `npm run build` ok; `npm run e2e` (desktop + mobile) → 49 passed, 13 skipped (desktop-only/mobile-only and `SCREENSHOTS`), was 45 passed, 13 skipped.

### Phase 30
- Files: `frontend/vercel.json`, `frontend/nginx.conf`, new `frontend/nginx-security-headers.conf`, `Dockerfile` (D-34). The CSP is `Content-Security-Policy-Report-Only` (decision 7); no HSTS in nginx.
- `node -e "JSON.parse(...vercel.json...)"` → valid.
- `docker compose up --build --wait` (all three healthy). `curl -sI http://127.0.0.1:8501/` and `/sw.js` show `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(), ...`, `Content-Security-Policy-Report-Only: default-src 'self'; ...`; `/sw.js` still has `Cache-Control: no-cache`. `/api/health` (a HEAD request answers 405 as before) carries the headers too.
- One-off Playwright script (kept outside the repo): open `http://127.0.0.1:8501`, type `7*6=` on the keyboard, save `8 + 5` in the Saved form, toggle X-ray, wait for fonts → **0 console messages, 0 Content-Security-Policy reports, 0 failed requests**; fonts loaded: Inter, JetBrains Mono; saved row `8 + 5 = 13`. PostHog was not loaded (no key in Compose), so its two hosts in the CSP can only be confirmed on the live site (Needs human).
- `docker compose down -v` done.

### Phase 31
- New `docs/SECURITY.md` (what is protected, F1–F9 with status and commits, how each control works with file and function names, how to verify locally and live, limitations, owner actions, `## הסבר בעברית` with 13 bullets that start with a Hebrew word). `README.md`: "Security" section and the test counts (81 and 45). `AGENTS.md`: Status row and Open tasks, backend row, repo layout, 5.2 optional env vars, 5.3 order of setting the token, 5.4 PostHog wording corrected (F7), new gotchas (every `/api` call through `request()`, nginx `add_header` inheritance, `VERCEL` decides the docs switch, in-place upgrade in `init_db`). `CLAUDE.md`: Run 4 marked complete.
- Full regression on the final tree: `cd backend; uv run pytest -q` → 81 passed, ruff check + format clean · `cd ai-service; uv run pytest -q` → 45 passed, ruff check + format clean, `uv run python ../evals/run_evals.py` → 26/28 = 92.9% (`evals/results.md` reverted: only date and latency changed) · `cd frontend; npm test` → 64 passed, `npm run build` ok, `npm run e2e` → 49 passed, 13 skipped.
- Clean clone: `git clone --branch security/hardening` into a temp folder (working tree clean, at `785cc43`), `docker compose up --build --wait` (3 healthy, no keys), then the `ci.yml` smoke steps unchanged with no header → all passed ("SMOKE OK"). Two extra calls with different `X-Client-Id`: A creates a row and lists it; B lists `[]`; B's GET and DELETE on A's row → 404; A's GET of its own row → 200; no header on A's row → 404; header `nope` → 400 `Invalid X-Client-Id header.`; `/api/docs` locally → 200. With the AI service stopped: `/ai/parse` → 503 `{"detail":"AI assistant unavailable. Try again later."}` and CRUD still works. Then `docker compose down -v` and the temp clone removed.

## R4.5 Final report

Run 4 (phases 25–31) is complete on branch `security/hardening`; tag `security-ready`. Every local check is green.

| Finding | Result |
| --- | --- |
| F1 No ownership | Fixed: `X-Client-Id` per browser; foreign rows are 404; no header = shared `public` bucket (phases 28, 29) |
| F2 No row cap | Fixed: 100 per owner (409), 10,000 total (503) (phase 28) |
| F3 AI service without token | Fixed on 2026-12-17: the owner set `AI_SERVICE_TOKEN` in both Vercel projects (Needs human 2, done) |
| F4 Public `/docs` | Fixed: off on Vercel, on elsewhere, `API_DOCS` overrides (phases 26, 27) |
| F5 No security headers | Fixed: 4 headers + CSP report-only, Vercel and nginx (phase 30); enforcing is a follow-up |
| F6 503 echoed upstream error | Fixed: fixed text, reason in the server log (phase 26) |
| F7 PostHog text capture | Fixed: masking, no recording, no cookie; docs wording corrected (phases 29, 31) |
| F8 AI output limits | Fixed: 300 characters, finite numbers, violations are 422 (phase 27) |
| F9 No paging | Fixed by the 100-per-browser cap (phase 28) |

Test counts, before → after: backend 55 → 81, ai-service 36 → 45, frontend unit 54 → 64, e2e 45 → 49 passed (13 skipped both times), evals 26/28 → 26/28.

Decisions: D-28 `API_DOCS` typo falls back to the `VERCEL` rule · D-29 strict plain-form v4 id, per-owner cap checked first, broken cap env falls back · D-30 upgrade runs only when `owner_id` is missing (no lock on a normal cold start) · D-31 caps are not atomic (one or two rows over under a race) · D-32 client id details (injected storage and crypto, one catch for every failure) · D-33 *Deviation:* the Saved panel help line is a plain English string (the panel has no i18n keys) · D-34 nginx headers in one include file with a `COPY` line in the root `Dockerfile`.

Needs human: see R4.3.

### Published
- PR #48 <https://github.com/EASS-PART-A-2026-X/calculator-app/pull/48>, opened 2026-12-17 from `security/hardening` (tag `security-ready` pushed).
- Local checks (all green): backend 81 passed · ai-service 45 passed, evals 26/28 · frontend unit 64 passed, build ok, e2e 49 passed (13 skipped) · ruff check and format clean · clean-clone Compose smoke test passed.
- PR checks in the course org: **ran this time and all 7 passed** (Lint backend, Lint ai-service, Backend tests, AI service tests, Frontend unit tests and build, Browser e2e 1m13s, Docker Compose integration 44s), run <https://github.com/EASS-PART-A-2026-X/calculator-app/actions/runs/50041648585>. The org's Actions billing seems to be fixed again; not confirmed by the lecturer.

### Published (follow-up: F3 fixed, docs only)
- PR #49 <https://github.com/EASS-PART-A-2026-X/calculator-app/pull/49>, 2026-12-17, branch `docs/f3-token-set`. Changes only `docs/SECURITY.md`, `AGENTS.md` and this log; no code, so there are no local test counts to report (the Run 4 counts above are unchanged).
- The facts about `AI_SERVICE_TOKEN` (set in both Vercel projects, direct `/parse` 401, Ask the bot works) come from the owner; they were not re-checked against the live hosts by the agent.
- PR checks: see the PR; docs-only changes are skipped by CI (FIX-09).
