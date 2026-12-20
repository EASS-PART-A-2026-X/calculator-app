# Calculator App

A calculator with saved history and an AI helper, built as three services: a React/Vite **frontend**, a FastAPI + SQLite
**backend** (the only owner of the data), and a Pydantic AI **ai-service** that turns a sentence like "what is 15% of 80"
into a structured calculation. Everything runs with one command and **no API key**.

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>React UI"] -->|"http :8501<br/>/ and /api/*"| FE["frontend<br/>nginx (non-root)"]
    FE -->|"/api/* to :8000"| BE["backend<br/>FastAPI + SQLModel"]
    BE --- DB[("SQLite<br/>volume calculato-data")]
    BE -->|"POST /parse<br/>timeout + retry"| AI["ai-service<br/>Pydantic AI agent :8001"]
```

Calls only go one way: frontend, then backend, then ai-service. The browser never reaches the ai-service or the database.
If the AI fails, the backend answers `503` for `/ai/parse` only; saving, editing and deleting calculations keep working.

## Runbook

Requirements: Docker with Compose. No keys, no `.env`.

```bash
git clone <this repo> && cd calculator-app
docker compose up --build --wait      # about 40 s the first time; waits until all 3 services are healthy
```

Open <http://localhost:8501>. Try "Ask in words" with `what is 15% of 80`, then press Save.

```bash
curl localhost:8501/api/health       # {"status":"ok"} through the frontend proxy
docker compose stop ai-service       # simulate an AI outage: "Ask" shows a friendly message, saving still works
docker compose start ai-service
docker compose down                  # data is kept in the volume; add -v to delete it
```

Optional settings (ports, a real model) are listed in [.env.example](.env.example).

**Troubleshooting**

| Symptom | Fix |
| --- | --- |
| `port is already allocated` | change `FRONTEND_PORT` / `BACKEND_PORT` in a `.env` file (copy `.env.example`) |
| `docker compose` cannot connect to the daemon | start Docker Desktop and wait until it says "running" |
| UI shows "Server unreachable" | `docker compose ps`: backend must be `healthy`; `docker compose logs backend` |
| "AI assistant unavailable" | `docker compose ps ai-service`; saving calculations manually still works meanwhile |
| Want a clean database | `docker compose down -v` |

## The app

![Calculator UI: rail, sidebar with history and saved list, calculator and chat](docs/screenshots/redesign-1280.png)

## Design and X-ray mode

The UI is a chat-app layout: an icon **rail**, a **sidebar** (this browser's history, the saved list from the
server, and a status card with one dot per service), the **calculator**, and a chat-style **Ask the bot** panel.
On phones the rail becomes a bottom tab bar and the regions stack. Screenshots at 390, 768 and 1280 px are in
[docs/screenshots/](docs/screenshots/).

**X-ray mode** (the eye icon in the rail) makes the invisible parts of a frontend visible:

- dashed outlines and tags show which component is which and its current state (`Calculator · typing`, `SavedCalculations · loading`, ...);
- the inspector lists every request the page sends to the backend (method, path, status, milliseconds) and every analytics event;
- it costs nothing while off: no panel is rendered and nothing polls.

Demo: switch X-ray on, save a calculation and watch `POST /api/calculations 201` appear. Then run
`docker compose stop ai-service`, ask the bot something and watch `POST /api/ai/parse 503` appear while saving by hand still works.

## Features

- Arithmetic with correct precedence, parentheses, decimals, percentages (`%`) and sign toggle (`±`)
- Safe parser, with no `eval`
- Full keyboard support: digits and operators, `Enter` to calculate, `Backspace` to delete, `Esc` to clear
- History of your last five results, kept across reloads
- Preferences for precision, notation (auto, fixed, scientific), language (English, German), compact keypad and touch feedback
- Installable PWA that works offline
- Respects reduced-motion, high-contrast and forced-colors settings
- Error boundary with a recovery screen if the UI crashes

The expression calculator itself runs entirely in the browser; the saved-calculations panel needs the backend.

## Project layout

| Path | Purpose |
| --- | --- |
| `frontend/` | React UI (`src/layout/` app shell, `src/xray/` X-ray mode), expression engine, unit tests (`src/**/*.test.js`), Playwright e2e tests (`e2e/`) |
| `backend/` | FastAPI CRUD API for saved calculations, persisted in SQLite, plus `POST /ai/parse` (see [backend/README.md](backend/README.md)) |
| `ai-service/` | Pydantic AI agent behind `POST /parse` (see [ai-service/README.md](ai-service/README.md)) |
| `evals/` | Dataset, runner and measured results for the AI parser (see [evals/README.md](evals/README.md)) |
| `compose.yaml`, `.env.example` | The three services, health checks, volume, optional settings |
| `Dockerfile`, `frontend/nginx.conf` | Frontend image: Vite build served by non-root nginx, `/api/` proxied to the backend |
| `backend/Dockerfile`, `ai-service/Dockerfile` | Multi-stage, non-root Python 3.14 images |
| `scripts/` | Local validation and container smoke-test scripts (PowerShell) |
| `.github/workflows/ci.yml` | CI: ruff, unit tests, evals, browser e2e, Docker Compose integration |

## Run locally

```powershell
cd frontend
npm install
npm run dev
```

Backend (needed for the saved-calculations panel):

```powershell
cd backend
uv sync
uv run uvicorn app.main:app --reload
```

See [backend/README.md](backend/README.md) for the API, validation rules and Docker usage.

## Test

```powershell
# Frontend unit tests, build, and browser e2e tests (the e2e run starts its own backend)
cd frontend
npm test
npm run build
npx playwright install chromium
npm run e2e

# Backend and AI service (81 and 45 tests; no real LLM is ever called)
cd backend;    uv run pytest -q; uv run ruff check .; uv run ruff format --check .
cd ai-service; uv run pytest -q; uv run ruff check .; uv run ruff format --check .

# AI evals (offline model, writes evals/results.md)
cd ai-service; uv run python ../evals/run_evals.py

# Everything, from the repository root
.\scripts\validate.ps1
```

Container smoke tests: `.\scripts\integration.ps1` (frontend) and `.\scripts\backend-integration.ps1` (backend). CI runs the full Compose smoke test (`compose-integration` job).

## EX2: browser frontend integrated with the backend

The "Saved calculations" panel under the calculator talks to the backend through same-origin `/api`
(Vite proxies `/api` to the backend, stripping the prefix, so no CORS is needed).

**Run both together**

```powershell
cd backend;  uv sync; uv run uvicorn app.main:app --port 8000     # terminal 1
cd frontend; npm install; npm run dev                              # terminal 2, open http://localhost:5173
```

| Criterion | Implementation | Test |
| --- | --- | --- |
| Calls the backend from the browser | `frontend/src/api.js` (`fetch` on `/api/calculations`, 8 s timeout) | `src/api.test.js` (12 tests) |
| Create / Read / Update / Delete in the UI | `frontend/src/SavedCalculations.jsx` | `e2e/saved-calculations.spec.js` (full CRUD) |
| Loading state | skeleton rows, buttons disabled while a request runs | e2e (load failure + Retry) |
| Empty state | "No saved calculations yet" + "Save your first calculation" | e2e (CRUD ends in the empty state) |
| Error state | one message per error kind, `role="alert"`, Retry; "server unreachable" on network errors | `api.test.js` per kind, e2e abort + Retry |
| Validation (422) | per-field messages parsed from FastAPI `detail[]` | `api.test.js`, e2e (divide by zero) |
| Form never loses input | draft in `sessionStorage`, cleared only after a successful save | `src/savedDraft.test.js`, e2e |
| PATCH sends only changed fields | `changedFields()` in `savedDraft.js` | `savedDraft.test.js` |
| Service worker leaves the API alone | `/api/` bypass in `public/sw.js` | n/a |
| CI | job `e2e` in `.github/workflows/ci.yml` | n/a |

**One-minute demo**

1. Start backend and frontend (above). The panel shows the empty state.
2. Save `12 × 3`: the row `12 × 3 = 36` appears. Reload: it is still there (SQLite).
3. Try `5 ÷ 0`: the error appears next to the second number, and nothing is saved.
4. Edit the row (change the second number to 4) and delete it with the inline confirmation.
5. Stop the backend, press Save: "Server unreachable" with a Retry button, and the form keeps its values.
   Start the backend, press Retry: it saves.

## EX3: complete 3-service product, requirements and evidence

| Requirement | Evidence |
| --- | --- |
| 3 independent services, each in its own container | `compose.yaml`: `frontend` (8501), `backend` (8000), `ai-service` (8001, internal only) |
| One-way calls frontend, backend, ai-service | nginx proxies only `/api/` to the backend; only the backend has `AI_SERVICE_URL`; no CORS needed |
| Backend owns the data | SQLite in the `calculato-data` volume, mounted only into `backend` |
| Pydantic AI agent with a tool and structured output | `ai-service/app/agent.py`: `output_type=ParsedCalculation`, tool `calculate_tool` |
| Works with no secret or paid key | default model is an offline `FunctionModel` rule parser (`ai-service/app/offline.py`); Compose needs no `.env` |
| AI failure never breaks CRUD; backend answers 503 | `backend/app/ai_client.py` (5 s timeout, 1 retry); `tests/test_ai.py::test_crud_works_while_the_ai_is_down`; CI step "AI down -> 503, CRUD still works" |
| ai-service failures are 422 / 429 / 504 | `ai-service/app/main.py`; `tests/test_parse.py` |
| Loading / Error / Empty states in the UI | `SavedCalculations.jsx`, `AskAi.jsx`; `e2e/saved-calculations.spec.js`, `e2e/ask-ai.spec.js` |
| Tests never call a real LLM | `TestModel` / `FunctionModel` only (`ai-service/tests/`), `httpx.MockTransport` in the backend |
| Evals with measured results | `evals/`: 26/28 = 92.9% with the offline model (the 2 misses are deliberate "hard" cases) |
| Non-root containers | frontend `nginx-unprivileged` (uid 101), backend and ai-service uid 10001 |
| Healthchecks and `depends_on: service_healthy` | `compose.yaml` |
| CI | `.github/workflows/ci.yml`: lint, frontend, backend, ai-service, e2e, compose-integration |
| Python 3.14 + uv, FastAPI, Pydantic, SQLModel, React/Vite | `pyproject.toml` files, `.python-version`, `frontend/package.json` |

Counts at the time of writing: frontend 44 unit tests and 20 Playwright e2e tests (desktop + mobile), backend 55 tests, ai-service 36 tests.

## Security

Run 4 hardened the app after a review of the live site. Saved calculations now belong to one browser (a random id
the browser keeps, sent as `X-Client-Id`; no login, and curl or Swagger without the header use a shared `public`
bucket). There are row caps (100 per browser, 10,000 in total), the cloud API and AI hosts hide `/docs`, the AI
service limits its output, the web app sends security headers (including an enforced Content-Security-Policy), and
PostHog masks text and records no sessions. What is left on purpose (no accounts, no per-IP rate limit) and how to
verify each control: [docs/SECURITY.md](docs/SECURITY.md) (it ends with a Hebrew summary for the oral defense).

## Live deployment (optional, free cloud)

The course setup (`docker compose up --build --wait`, SQLite, offline model) needs no keys and is
unchanged. On top of it, the same code can run in the cloud, switched on only by environment
variables: Vercel (3 projects), Supabase Postgres, Groq and PostHog. Step-by-step for the human:
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Live URL: <https://oriko9-calc-web.vercel.app>

```mermaid
flowchart LR
  subgraph Local["Local / Compose (no keys)"]
    L1[Browser] --> L2[nginx :8501] --> L3[backend :8000] --> L4[(SQLite volume)]
    L3 --> L5[ai-service :8001<br/>offline model]
  end
  subgraph Cloud["Cloud (env vars only)"]
    C1[Browser] --> C2[Vercel: web] -->|rewrite /api| C3[Vercel: api]
    C3 --> C4[(Supabase Postgres)]
    C3 -->|X-Internal-Token| C5[Vercel: ai] --> C6[Groq]
    C1 -.events.-> C7[PostHog]
  end
```

## Open-source contributions (EVIDENCE)

Course requirement: 3 personal PRs merged into official repositories with more than 10,000 stars on the day the PR was opened. All three are merged.

| # | Student / GitHub | Repo | License | Stars (date checked) | PR | Contribution | Merge commit | Status |
|---|---|---|---|---|---|---|---|---|
| 1 | Ori / [@oriko9](https://github.com/oriko9) | [symfony/symfony](https://github.com/symfony/symfony) | [MIT](https://github.com/symfony/symfony/blob/6.4/LICENSE) | 31,459 (2026-11-19, PR opened same day) | [#68289](https://github.com/symfony/symfony/pull/68289) | Native-speaker review of 37 flagged Hebrew (he) Form/Validator translations; 4 wording fixes + 5 fixes to already-reviewed strings (Fix #64499) | [d3ef714](https://github.com/symfony/symfony/commit/d3ef71457acd3a2185a5628e675a0d8b90657cae) | ✅ Merged 2026-11-19 by nicolas-grekas |
| 2 | Ori / [@oriko9](https://github.com/oriko9) | [filamentphp/filament](https://github.com/filamentphp/filament) | [MIT](https://github.com/filamentphp/filament/blob/4.x/LICENSE.md) | 32,552 (2026-11-24, PR opened same day) | [#21101](https://github.com/filamentphp/filament/pull/21101) | Added 208 missing Hebrew (he) translations (incl. new MFA and email-change files) + 3 fixes | [1824de0](https://github.com/filamentphp/filament/commit/1824de0f728942931ecc0359b33350133549f7c3) | ✅ Merged 2026-11-24 by danharrin |
| 3 | Ori / [@oriko9](https://github.com/oriko9) | [usememos/memos](https://github.com/usememos/memos) | [MIT](https://github.com/usememos/memos/blob/main/LICENSE) | 64,670 (2026-11-24, PR opened same day) | [#6635](https://github.com/usememos/memos/pull/6635) | Translated 46 Hebrew strings still in English (usage limits, move up/down) + 3 fixes | [fe700aa](https://github.com/usememos/memos/commit/fe700aa90f4bcff5540b47d53dbd55a97dcee17e) | ✅ Merged 2026-11-26 by boojack |

## Engineering notes: multi-agent experiment and recovery

The app was first built by two GitHub Copilot CLI agents (A and B) working in turns in one shared clone, driven by a local script (`scripts/copilot-loop.ps1`).

- **Coordination.** An MQTT task queue was tried first, using a seed script that published tasks to `copilot/project/tasks/#`. In practice the agents coordinated through a GitHub issue that acted as a mutex: issue #1, "Sequential Copilot A/B loop", whose `turn:A` / `turn:B` labels said whose turn it was. Each turn the active agent pulled `main`, stashed any leftover changes as `loop-leftover`, committed, pushed and handed the label to the other agent.
- **What it produced.** About 37 commits and roughly 30 feature issues in about an hour and a half. The app grew quickly: parser, PWA, i18n, preferences, CI and e2e tests.
- **Where it broke.** The agents could not reliably verify that an issue was really done, so the backlog never converged. CI had been red for the last two loop commits, two orphaned `loop-leftover` stashes were left behind, and the repo filled up with loop scripts, agent prompts and logs.
- **Recovery.** The loop processes were stopped manually. The repo was then cleaned up and stabilized with Claude Code:
  - transient files, loop scripts and agent notes were removed;
  - a few high-value issues were implemented;
  - the two CI failures were fixed;
  - the backlog was closed, with each issue marked implemented, already done, or not planned.
- **Lesson.** Agents need an objective "done" check, such as tests or CI, tied to each issue. A turn-taking lock on its own is not enough.

## AI-Use Note

**Tools used**
- GitHub Copilot CLI agents ran in a sequential A/B loop to build the initial app and open, work and label issues.
- Claude Code (Anthropic) was used for repository recovery, cleanup, the final features, the README and verification.
- For EX2 and EX3, Claude Code ran unattended through a written plan (`CLAUDE.md`) and logged every step and decision in `docs/AUTORUN_LOG.md`. It wrote the API client, the Saved calculations and Ask in words UI, the ai-service, the backend AI integration, Docker Compose, the evals and the CI changes.
- The AI feature is a Pydantic AI agent. By default it uses a deterministic offline rule parser, not a language model, so results are reproducible and need no key.

**Help received**
- The Copilot agents wrote most of the initial frontend, backend, CI and tests, and set up the issue-label mutex.
- Claude Code did the following:
  - checked the local and remote state;
  - found the still-running loop;
  - removed transient and experimental files;
  - implemented issues #2 (persisted history), #6 (percent and sign toggle), #10 (high contrast) and #21 (error boundary);
  - fixed a CI startup race and removed a CI step that hung;
  - rewrote this README and captured the screenshot;
  - closed all remaining issues with a reason on each.

**Checks performed**
- Frontend: 44 unit tests (`npm test`), a production build, and 20 Playwright e2e tests on desktop and mobile (`npm run e2e`), all passing.
- Backend: 55 pytest tests (`cd backend; uv run pytest -q`); ai-service: 36 pytest tests; ruff check and format are clean in both.
- Docker Compose: `docker compose up --build --wait`, then CRUD, AI parse, AI stopped (503, CRUD still works) and data kept across `down`/`up`, verified locally; AI evals 26/28.
- GitHub Actions CI was green on `main` for the earlier work. The new jobs (e2e, compose-integration) have not run on GitHub yet; every command in them was run locally.
- `git status` is clean and local `main` matches `origin/main`.
- The git log and issue list were reviewed by hand, and 0 issues remain open.
- I manually reviewed the git diff, inspected the implemented features and CI fixes, and verified the local test suite results.
