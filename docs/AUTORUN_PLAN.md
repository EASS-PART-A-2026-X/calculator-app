> Archived 2026-11-30: this is the plan the autonomous Claude Code runs followed (phases 0–16, all DONE). Current context lives in AGENTS.md.

# CLAUDE.md — calculator-app (EASS course project)

This repo is my product for the EASS course (HIT, semester A 2026–27). It grows across three
graded exercises: EX1 backend (done, small gaps), **EX2** frontend integration (due Mon 30.11.2026
23:59) and **EX3**, the complete 3-service AI product (due Mon 11.01.2027 23:59).
I must be able to explain every line in an oral defense, so keep code simple, readable and small.
No clever abstractions.

---

## CURRENT RUN: Run 2, free cloud deployment (phases 12–16)

Run 1 (phases 0–11) is DONE. Its log is in `docs/AUTORUN_LOG.md` (sections 1–5). Do not redo it.
Run 2 follows the same AUTONOMOUS RUN MODE rules below, with these differences:
- **Branch:** `autorun/deploy`, created from `autorun/ex2-ex3`. Commit per phase as before.
  At the end, create the local tag `deploy-ready`. Never push.
- **Log:** append a new top-level section `# Run 2 — Free cloud deployment` at the END of
  `docs/AUTORUN_LOG.md`, with the same sub-structure: Status table for phases 12–16, Decision
  log (continue numbering at D-09), Needs human, Action log, Final report.
- **Resume rule:** if that section exists, continue from its first phase not `DONE`.
- **Course rule that must stay true:** local `docker compose up --build --wait` from a clean clone
  must still work with **no keys at all**, using SQLite and the offline model. The cloud setup is
  an extra layer, switched on only by environment variables.

## AUTONOMOUS RUN MODE (read first, this overrides any habit of asking)

You are running **unattended, start to finish**. Nobody will answer questions until you are done.

1. **Never stop to ask.** When something is ambiguous, pick the most reasonable option that fits
   the course requirements below, record it in the Decision log, and continue.
2. **Resume-safe.** At the start of every session (and after any context compaction), read
   `docs/AUTORUN_LOG.md` first, find the first phase that is not `DONE`, and continue from there.
   Never redo a phase marked `DONE`.
3. **Order.** Run the phases in order, 0 → 11. One phase at a time.
4. **Definition of done.** A phase is `DONE` only when every **Verify** item passes. Paste the
   real command output (trimmed) into the log. Code that is written but not verified is not done.
5. **When something fails**, try to fix it, up to 3 genuinely different attempts. Still failing:
   mark the phase `BLOCKED` in the log with the exact error and what you tried, then continue with
   the next phase that does not depend on it. Come back to blocked phases at the end.
6. **Changes to the plan are allowed** when there is a real constraint (a library doesn't support
   Python 3.14, an API changed, a tool is missing, a requirement conflicts with existing code).
   Every deviation gets a Decision log entry: context, options considered, choice, why, and impact.
   Never silently drop a course requirement. If one can't be met, log it under **Needs human**.
7. **Log as you go**, not at the end. After each meaningful step, append to the Action log
   (what you did, which files, the result).
8. **Git.**
   - Work on branch `autorun/ex2-ex3`. Create it from `main` if it doesn't exist.
   - Commit once at the end of each `DONE` phase, with message `phase N: <summary>`.
   - After Phase 4, also create the local tag `ex2-complete`. After Phase 11, create `ex3-complete`.
   - **Never** `git push`, never force-push, never merge into or commit on `main`, never rewrite
     history, never delete branches. I will review and push myself.
9. **Safety.**
   - Never commit secrets, `.env`, or `*.db`.
   - Don't delete user files outside what a phase requires.
   - Clean up any Docker containers, images and volumes you create for testing. Prefix their
     names with `autorun-`.
   - No paid API keys anywhere. Everything must run offline/free.
10. **When finished** (all phases `DONE`, or the rest `BLOCKED`), write the **Final report**
    section of the log and stop.

---

## Architecture rules (course requirements, non-negotiable)
- 3 independent services, each in its own container:
  - **frontend** (port **8501**): browser UI, Loading/Error/Empty states, never touches the DB.
  - **backend** (port **8000**): the only entry point and the only owner of the DB
    (`data/` volume). Returns 422 for bad input, 404 for missing, and **503 when the AI fails**.
  - **ai-service** (port **8001**): Pydantic AI agent with tools + structured output. Reached
    **only by the backend**, never by the browser. Its failures come back as 429/504 and never
    break CRUD.
- Communication is one-way: frontend → backend → ai-service.
- `docker compose up --build --wait` brings everything up from a clean clone **without any
  secret or paid key**.
- Tests never call a real LLM. Use Pydantic AI `TestModel` / `FunctionModel`.
- Containers run as non-root.
- Stack: Python **3.14** + **uv**, FastAPI, Pydantic, SQLModel/SQLite, Pydantic AI, React (Vite),
  Docker + Compose, GitHub Actions.

## Current layout
| Path | What |
| --- | --- |
| `backend/` | FastAPI + SQLModel + SQLite (uv). App factory `create_app(database_url)` in `app/main.py`. Schemas in `app/models.py`. DB in `app/db.py` (`DATABASE_URL`). Tests in `tests/` (each test gets its own tmp SQLite file). |
| `frontend/` | React 18 + Vite 5. `src/main.jsx` = expression calculator (local-only). Pure logic in `src/*.js` with `node --test` tests. Playwright e2e in `e2e/` (currently runs against `vite preview` on :4173). |
| `frontend/public/sw.js` | Service worker (PWA offline cache). |
| `Dockerfile` (root) | Frontend image: Vite build → nginx. |
| `backend/Dockerfile` | Backend image: single-stage today, non-root, volume `/app/data`. |
| `.github/workflows/ci.yml` | Frontend unit + build, backend pytest, container smoke tests. |
| `scripts/*.ps1` | Local validation / smoke scripts (Windows PowerShell). |

Backend API: `POST /calculations` (201), `GET /calculations?offset&limit`,
`GET /calculations/{id}`, `PATCH /calculations/{id}` (partial, re-validated),
`DELETE /calculations/{id}` (204). Body is `{operation, a, b}`, where `operation` ∈
`add|subtract|multiply|divide`. The server computes `result`.

## Commands
```powershell
cd backend; uv sync; uv run uvicorn app.main:app --reload --port 8000
cd backend; uv run pytest -q
cd frontend; npm install; npm run dev
cd frontend; npm test; npm run build; npm run e2e
.\scripts\validate.ps1
```

## Decisions already made (don't relitigate; log a deviation only if forced)
- **Create flow = a dedicated form** in a new "Saved calculations" panel (`a`, `operation` select,
  `b`). It maps 1:1 to the API. The existing expression calculator stays local-only.
- **Same-origin `/api`.** The UI calls relative `/api/...` URLs.
  - Dev/preview: Vite `server.proxy` + `preview.proxy` → `API_PROXY_TARGET` (default
    `http://127.0.0.1:8000`), stripping `/api`.
  - Compose: the frontend nginx proxies `/api/` → `http://backend:8000/`.
  - No CORS in the backend.
- The service worker must **not** cache or intercept `/api/*`.
- **AI feature = "Ask in words".** The user types e.g. "what is 15% of 80" or "divide 144 by 12".
  The ai-service returns a structured `{operation, a, b, explanation}`. The UI shows it, and the
  user saves it as a normal calculation (via POST).
- **AI without keys.** The default model is a deterministic offline `FunctionModel` (rule-based
  parser), so Compose works with no key. A real provider is optional, enabled only via env vars
  documented in `.env.example` (e.g. `AI_MODEL=ollama:...` or an OpenAI-compatible URL).
  Unset → offline model.
- New code goes in new files. `main.jsx` gets only small mount changes.

---

## PHASES

### EX2 — Browser frontend integrated with the backend

**Phase 0 — Close EX1 gaps**
Files: `backend/app/main.py`, `backend/tests/test_main.py`, `backend/Dockerfile`,
`backend/pyproject.toml`, `backend/.python-version`, `backend/uv.lock`,
`.github/workflows/ci.yml`, `README.md`, `backend/README.md`
- [ ] `GET /health` → `{"status":"ok"}`. Keep `/healthz` as an alias. Add a test.
- [ ] Python 3.14 everywhere: `requires-python = ">=3.14"`, `.python-version`, `uv lock`, CI,
      Dockerfile base `python:3.14-slim`.
- [ ] Multi-stage `backend/Dockerfile`: builder stage runs `uv sync --frozen --no-dev` into
      `/opt/venv`. Runtime stage copies venv + `app/`. Non-root, `VOLUME /app/data`, uses `/health`.
- [ ] READMEs: fix the stale test count. Document `/health` and the volume run command.
Verify: `uv run pytest -q` green · `docker build` ok · volume scenario: run
`-v autorun-calc-data:/app/data`, POST, `docker rm -f`, rerun, GET still returns the item ·
`/health` → 200.

**Phase 1 — API client module**
Files: `frontend/src/api.js`, `frontend/src/api.test.js`, `frontend/vite.config.js`,
`frontend/public/sw.js`
- [ ] `listCalculations`, `getCalculation`, `createCalculation`, `updateCalculation`,
      `deleteCalculation` via `fetch` on `/api/calculations`. `fetch` is injectable for tests.
- [ ] `AbortController` timeout (~8s).
- [ ] `ApiError` with `kind`: `network` | `validation` (per-field messages parsed from FastAPI
      `detail[]`) | `not_found` | `server`.
- [ ] Vite `server.proxy` + `preview.proxy` for `/api`.
- [ ] `sw.js` bypasses `/api/`.
Verify: `npm test` (new tests per error kind + 422 parsing) and `npm run build` green.

**Phase 2 — "Saved calculations" panel (CRUD UI)**
Files: `frontend/src/SavedCalculations.jsx`, `frontend/src/savedDraft.js` (+test),
`frontend/src/styles.css`, `frontend/src/main.jsx` (mount only)
- [ ] List (GET on mount). Rows show `a op b = result` with Edit/Delete buttons.
- [ ] **Loading**: skeleton rows, buttons disabled while a request is in flight.
- [ ] **Empty**: friendly text + "Save your first calculation" (focuses the form).
- [ ] **Error**: a clear message per error kind, `role="alert"`, a **Retry** button. Network
      errors say "server unreachable".
- [ ] Create form. 422 errors shown next to the relevant field.
- [ ] Edit sends PATCH with only the changed fields. Delete uses an inline confirm (no
      `window.confirm`). 404 after delete is handled gracefully.
- [ ] Draft preserved in `sessionStorage`, cleared only after a successful save. A failed save
      never clears the form.
- [ ] Accessible labels on every control.
Verify: `npm test` + `npm run build` green · a scripted check with the backend running (create /
edit / delete) · a check with the backend stopped (error + Retry, form keeps its values).

**Phase 3 — Playwright UI tests**
Files: `frontend/e2e/saved-calculations.spec.js`, `frontend/playwright.config.js`
- [ ] `webServer` starts the backend (`uv run uvicorn` in `../backend`, temp `DATABASE_URL`,
      waits on `/health`) and `vite preview`.
- [ ] Test: the full CRUD flow from the UI, ending in the empty state.
- [ ] Test: `page.route('**/api/**', r => r.abort())` → error + Retry shown, form values kept →
      unroute → Retry → save succeeds.
- [ ] The existing calculator e2e tests still pass.
Verify: `npm run e2e` green (desktop + mobile).

**Phase 4 — EX2 CI + docs**
Files: `.github/workflows/ci.yml`, `README.md`
- [ ] CI job `e2e`: uv + Python 3.14 + Node 22 + Playwright chromium → `npm run e2e`. Upload the
      report on failure.
- [ ] README EX2 section: run backend + frontend together, a criteria → implementation/test table,
      and a one-minute demo script.
Verify: workflow YAML is valid (`npx --yes yaml-lint` or a python yaml load) · all local suites
green · commit · tag `ex2-complete`.

### EX3 — Complete 3-service product

**Phase 5 — ai-service (Pydantic AI)**
Files: `ai-service/**` (new: `pyproject.toml`, `uv.lock`, `.python-version`, `app/main.py`,
`app/agent.py`, `app/schemas.py`, `tests/`, `Dockerfile`, `README.md`)
- [ ] FastAPI on :8001. `GET /health`, `POST /parse` `{text}` → `{operation, a, b, explanation}`.
- [ ] A Pydantic AI `Agent` with `output_type` = the structured schema, and at least one tool
      (e.g. `calculate(operation, a, b)` to double-check, or `percent_of`).
- [ ] Model chosen from env. Default = offline `FunctionModel` rule parser (handles "add/plus",
      "minus", "times", "divided by", "X% of Y", digits/decimals).
- [ ] Failures map to HTTP: unparseable → 422, model timeout → 504, rate/quota → 429.
- [ ] Tests use `TestModel`/`FunctionModel` only: happy paths, unparseable text, timeout mapping.
- [ ] Multi-stage, non-root Dockerfile.
Verify: `uv run pytest -q` green in `ai-service/` · `docker build` ok · `curl /parse` works with no
env vars set.

**Phase 6 — Backend ↔ ai-service integration**
Files: `backend/app/ai_client.py` (new), `backend/app/main.py`, `backend/app/models.py`,
`backend/pyproject.toml`, `backend/tests/test_ai.py` (new)
- [ ] `POST /ai/parse` in the backend calls `AI_SERVICE_URL` (default `http://127.0.0.1:8001`)
      with httpx, a timeout (~5s) and 1–2 retries with backoff on network errors/5xx only.
- [ ] Any AI failure (down, timeout, 429/504/5xx) → **503** with a clear `detail`. CRUD endpoints
      do not depend on the AI at all.
- [ ] Tests mock the AI (e.g. `httpx.MockTransport`): success, AI down → 503, timeout → 503,
      and CRUD still works while the AI is down.
Verify: `uv run pytest -q` green.

**Phase 7 — Frontend "Ask in words"**
Files: `frontend/src/AskAi.jsx` (new), `frontend/src/api.js` (+test), `frontend/src/styles.css`,
`frontend/e2e/ask-ai.spec.js` (new), `frontend/src/main.jsx` (mount only)
- [ ] Text input → `/api/ai/parse` → shows `a op b` + explanation → a "Save" button that uses the
      normal create.
- [ ] 503 → "AI assistant unavailable, you can still save calculations manually". The typed text
      is kept, and a Retry button is shown.
- [ ] e2e: the happy path through the real stack (backend + ai-service via `webServer`), plus an
      AI-down case via `page.route`.
Verify: `npm test`, `npm run build`, `npm run e2e` green.

**Phase 8 — Docker Compose**
Files: `compose.yaml` (new), `frontend/nginx.conf` (new), `Dockerfile` (root, frontend),
`.env.example` (new), `.dockerignore`
- [ ] 3 services: `frontend` (host **8501** → nginx; use `nginxinc/nginx-unprivileged` so it runs
      non-root), `backend` (8000), `ai-service` (no host port needed; internal only).
- [ ] nginx serves the SPA (with history fallback) and proxies `/api/` → `backend:8000`.
- [ ] Named volume for backend `/app/data`. Internal network. Healthchecks on all 3 (use python /
      wget available in each image). `depends_on` with `condition: service_healthy`.
- [ ] `.env.example` lists every variable with safe defaults. Compose works with **no** `.env`.
Verify: `docker compose up --build --wait` → all healthy · `curl localhost:8501` serves the UI ·
`curl localhost:8501/api/health` ok · full CRUD via `localhost:8501/api` ·
`docker compose stop ai-service` → CRUD still works and `/api/ai/parse` → 503 ·
`docker compose down` then `up` → the data is still there · `docker compose down -v` at the end.

**Phase 9 — Evals**
Files: `evals/dataset.jsonl` (new), `evals/run_evals.py` (new), `evals/results.md` (new),
`evals/README.md` (new)
- [ ] 20–30 cases (`text` → expected `{operation,a,b}`), including tricky and invalid ones.
- [ ] A script runs them against the agent (offline model by default) and reports accuracy,
      per-case pass/fail and latency.
- [ ] Commit the measured results to `evals/results.md` (real numbers, no invented ones).
Verify: `uv run python evals/run_evals.py` runs and writes results.

**Phase 10 — CI for the full product**
Files: `.github/workflows/ci.yml`, `pyproject.toml`s (ruff config)
- [ ] Lint: `ruff check` (+ `ruff format --check`) for backend and ai-service.
- [ ] Unit tests: backend, ai-service, frontend.
- [ ] e2e job (from Phase 4, extended to start ai-service).
- [ ] Integration job: `docker compose up --build --wait` → smoke curls (UI, CRUD, AI parse,
      AI-down → 503) → `docker compose down -v`.
- [ ] Triggers on push + pull_request. Least-privilege `permissions`.
Verify: YAML valid · every command the workflow runs also passes locally.

**Phase 11 — Runbook, clean-clone check, final report**
Files: `README.md`, `docs/AUTORUN_LOG.md`
- [ ] README: overview, an architecture diagram (mermaid), **Runbook** (clone → `docker compose
      up --build --wait` → open :8501, no keys needed), how to test, how to run evals,
      troubleshooting, an EX2/EX3 requirements → evidence table, an updated AI-Use Note.
- [ ] Clean-clone rehearsal: `git clone` this branch into a temp dir → `docker compose up --build
      --wait` → CRUD + AI-down test → `down -v`. Delete the temp dir.
- [ ] Write the Final report in the log. Tag `ex3-complete`.

---

## RUN 2 — Free cloud deployment

### Why (context for decisions)
The course now requires the final project to be **deployed for free**, plus **PostHog analytics**.
The constraints:
- Vercel Hobby (free) cannot deploy from a private repo owned by a GitHub organization. Our repo
  is private in org `EASS-PART-A-2026-X`. So we mirror it automatically to a private personal
  repo, `Oriko9/calculator-app`, and Vercel deploys from there.
- Vercel functions have no persistent filesystem, so cloud data lives in **Supabase Postgres**
  (free). Locally and in Compose we keep SQLite.
- The real LLM in the cloud is **Groq** (free tier, rate-limited) via Pydantic AI's Groq model.
  Without a key, everything still uses the offline model.

### Target cloud architecture
| Piece | Where | Vercel project name (planned) | Root dir |
| --- | --- | --- | --- |
| Frontend (static Vite build) | Vercel | `oriko9-calc-web` | `frontend/` |
| Backend (FastAPI as a Vercel Function) | Vercel, region `fra1` | `oriko9-calc-api` | `backend/` |
| AI service (FastAPI as a Vercel Function) | Vercel, region `fra1` | `oriko9-calc-ai` | `ai-service/` |
| Database | Supabase Postgres (Frankfurt) | — | — |
| LLM | Groq (optional) | — | — |
| Analytics | PostHog (browser only) | — | — |

Flow: browser → `oriko9-calc-web` → (rewrite `/api/*`) → `oriko9-calc-api` → Supabase, and
`oriko9-calc-api` → `oriko9-calc-ai` (with a shared internal token) → Groq or offline model.

All secrets are set by the human in the Vercel dashboard and GitHub Secrets. **Never** write a
real key, token, password or connection string into any file. Use placeholders in docs and
`.env.example`.

### Phase 12 — Automatic mirror to the personal repo
Files: `.github/workflows/mirror.yml` (new), `docs/DEPLOYMENT.md` (new)
- [ ] The workflow triggers on push to `main` and on `workflow_dispatch`.
- [ ] It checks out with full history and force-pushes `HEAD:main` to
      `https://x-access-token:${{ secrets.MIRROR_TOKEN }}@github.com/${{ vars.MIRROR_REPO }}.git`.
      `MIRROR_REPO` defaults to `Oriko9/calculator-app` when the variable is unset.
- [ ] If `MIRROR_TOKEN` is not set, the job **skips with a notice** instead of failing, so CI stays
      green for graders and forks.
- [ ] `permissions: contents: read`. The token is never echoed.
- [ ] `docs/DEPLOYMENT.md` gets the human steps: create the empty private repo, create a
      fine-grained personal access token limited to that single repo with Contents read/write and
      an expiry after Feb 2027, add it as the repo secret `MIRROR_TOKEN`. Also note: never edit the
      personal repo directly, it is overwritten on every push.
Verify: YAML loads · `actionlint` if available (otherwise log that it was skipped) · a dry
reasoning check of the skip path, written in the log.

### Phase 13 — Backend: Postgres support + Vercel entrypoint + internal token
Files: `backend/app/db.py`, `backend/app/ai_client.py`, `backend/pyproject.toml`,
`backend/uv.lock`, `backend/vercel.json` (new), `backend/tests/test_db.py` (new),
`backend/tests/test_ai.py`
- [ ] `make_engine` accepts SQLite (unchanged behaviour) **and** Postgres URLs. Normalize
      `postgres://` / `postgresql://` → `postgresql+psycopg://`. For Postgres use `NullPool`
      (serverless-friendly), `pool_pre_ping=True` and `connect_args={"prepare_threshold": None}`
      (required by Supabase's transaction pooler on port 6543). Any other scheme still raises.
- [ ] Add a `psycopg[binary]` runtime dependency and re-lock.
- [ ] Tables are still created by `init_db` on startup (works on Postgres too).
- [ ] `ai_client` sends header `X-Internal-Token: $AI_SERVICE_TOKEN` when that env var is set.
- [ ] `backend/vercel.json`: region `fra1`. Make sure Vercel finds `app.main:app` (use
      `[tool.vercel] entrypoint` in pyproject or Vercel's auto-detection; check current Vercel
      docs and log what you chose).
- [ ] Tests (no real Postgres, no network): URL normalization, engine kwargs for Postgres vs
      SQLite, rejection of other schemes, the token header sent or not sent.
Verify: `uv run pytest -q` · `ruff check` + `ruff format --check` · `docker build` of the backend
still works · Compose still uses SQLite.

### Phase 14 — AI service: Groq model + internal token + Vercel entrypoint
Files: `ai-service/app/agent.py`, `ai-service/app/main.py`, `ai-service/pyproject.toml`,
`ai-service/uv.lock`, `ai-service/vercel.json` (new), `ai-service/tests/`, `.env.example`,
`evals/README.md`
- [ ] Add the `pydantic-ai-slim[groq]` dependency.
- [ ] `model_from_env`: if `GROQ_API_KEY` is set and `AI_MODEL` is empty, use a Groq model named by
      `GROQ_MODEL` (default: a current Groq model that supports tool calling; check Groq/Pydantic AI
      docs and log the choice). Existing `AI_MODEL` / `AI_BASE_URL` behaviour is unchanged.
      Nothing set → offline model.
- [ ] Groq errors keep the existing mapping: rate limit → 429, timeout → 504, other → 502.
      No silent fallback to the offline model; document why in the Decision log.
- [ ] If `AI_SERVICE_TOKEN` is set, `/parse` requires header `X-Internal-Token` with the same value,
      otherwise 401. `/health` stays open. Unset → no check (local/Compose).
- [ ] `ai-service/vercel.json`: region `fra1`, entrypoint as in Phase 13.
- [ ] Tests stay offline: Groq selection logic (just check which model class is built, no calls),
      token required / wrong / missing / disabled.
- [ ] `.env.example` and `evals/README.md`: document `GROQ_API_KEY`, `GROQ_MODEL`,
      `AI_SERVICE_TOKEN` with empty placeholder values, and how to run the evals with Groq locally.
Verify: `uv run pytest -q` · ruff clean · evals still 26/28 offline · docker build ok.

### Phase 15 — Frontend: Vercel config + PostHog analytics
Files: `frontend/vercel.json` (new), `frontend/src/analytics.js` (+ test, new),
`frontend/src/SavedCalculations.jsx`, `frontend/src/AskAi.jsx`, `frontend/src/main.jsx`,
`frontend/package.json`, `frontend/package-lock.json`, `frontend/public/sw.js`, `.env.example`
- [ ] `frontend/vercel.json`:
  - rewrite `/api/:path*` → `https://oriko9-calc-api.vercel.app/:path*`, which strips `/api`
    like nginx does;
  - SPA fallback to `/index.html`;
  - the service worker must not be cached forever.
  Keep the backend URL in ONE place and log it under Needs human (the human may get a different
  project URL).
- [ ] `analytics.js` wraps `posthog-js`:
  - init only when `VITE_POSTHOG_KEY` is set, with host `VITE_POSTHOG_HOST` (default
    `https://eu.i.posthog.com`);
  - every call is a no-op otherwise, so tests, e2e and Compose need no key;
  - autocapture pageviews;
  - custom events: `calculation_created`, `calculation_updated`, `calculation_deleted`,
    `ai_parse_succeeded`, `ai_parse_failed` (with `{kind}` only), `api_unreachable`;
  - no personal data and no typed text in events.
- [ ] `sw.js` must not cache PostHog requests.
- [ ] Unit test: the no-op path when there is no key, and event names stay stable.
Verify: `npm test` · `npm run build` · `npm run e2e` (no key) all green.

### Phase 16 — Docs, full regression, final report
Files: `README.md`, `docs/DEPLOYMENT.md`, `docs/AUTORUN_LOG.md`
- [ ] `docs/DEPLOYMENT.md`, a complete step-by-step for the human, in this order:
  1. the mirror;
  2. Supabase: copy the **transaction pooler** connection string (port 6543) and percent-encode
     the password;
  3. Vercel: 3 projects importing `Oriko9/calculator-app`, with the root dir, the env vars table
     per project and the function region;
  4. Groq key;
  5. PostHog project key;
  6. a smoke checklist on the live URL, including turning the AI off (unset its token or URL) to
     show the 503 behaviour.
- [ ] README: a short "Live deployment" section, a cloud-vs-local mermaid diagram and a link to
      DEPLOYMENT.md.
- [ ] Full regression: backend + ai-service pytest and ruff, frontend unit + build + e2e, and the
      Compose smoke script from CI (clean clone of `autorun/deploy` into a temp dir, then
      `down -v`).
- [ ] Final report in the Run 2 log section. Tag `deploy-ready`.

## Out of scope (never do)
Pushing to GitHub, opening PRs, posting on Discord, open-source contributions, paid services,
redesigning the existing calculator.


---
---

# RUN 3 — Redesign (chat-app layout) + X-ray learning layer  (phases 17–24)

> Added 2026-12-14. Run 1–2's "Out of scope: redesigning the existing calculator" no longer applies:
> Run 3 is exactly that redesign. Everything else in the AUTONOMOUS RUN MODE rules above still holds.

## Run 3 rules (on top of AUTONOMOUS RUN MODE)
- **Read `AGENTS.md` first** (architecture, deployment, rules, gotchas). Follow its rule 6 when you
  write anything for the owner in Hebrew.
- **Branch:** `autorun/redesign`, created from the latest `origin/main` (see Phase 17). One commit per
  phase, message `phase N: <summary>`. At the end, local tag `redesign-ready`. Never push, never merge.
- **Log:** append `# Run 3 — Redesign + X-ray` at the END of `docs/AUTORUN_LOG.md` with the same
  sub-structure (Status table for 17–24, Decision log from D-12, Needs human, Action log, Final report).
  Resume from its first phase that is not `DONE`.
- **The design to build** is the owner's approved mockup (Claude design canvas, 3 artboards: main screen,
  X-ray on, loading/empty/error): https://claude.ai/artifact/N2qrxPgjo1Gy1Kh7Ch8y22 . You can't open it,
  so everything you need from it is written below. Where something is unspecified, choose, keep it simple,
  and log a decision.
- **Course constraints that must stay true** after every phase:
  1. `docker compose up --build --wait` from a clean clone, no keys, all CRUD from the browser on :8501.
  2. EX2 behaviours: all 4 CRUD operations in the UI; Loading / Empty / Error states; server down → clear
     message + Retry, typed input kept; at least the existing e2e coverage.
  3. AI down → friendly message, CRUD keeps working.
- **Accessible names the e2e tests rely on — keep them exactly** (or update the test in the same phase and
  log why): `Calculator display`; buttons `=`, `÷`, `±`, `%`, `0`, `8`, `Clear`; `Your question`; button
  `Ask` (exact); `Saved to your calculations.`; `First number`, `Operation`, `Second number` (exact);
  `Save calculation`; `Save` (exact); `Save changes`; `Edit second number`; `Edit <expr>…` / `Delete <expr>…`
  row buttons; `Yes, delete`; `Retry`; text `No saved calculations yet.`; `role="alert"` for errors.
- **No new runtime dependencies** unless a phase says so. No CSS framework, no state library, no router.
- **Keep the code explainable**: small components, one job each, short comments on the "why".

## Design spec (from the mockup)

### Layout (desktop, ≥ 1024 px)
A row of four regions, full height:
1. **Rail** (72 px, `#0B0D10`): app mark (44 px rounded square, accent fill, simple Σ-like stroke icon),
   divider, icon buttons 44×44 (radius 12): Calculator, Saved, Ask the bot; spacer; **X-ray toggle**
   (`aria-pressed`, green when on); Settings (opens the existing preferences). Icons are inline stroke SVG
   (`aria-hidden`), every icon button has `aria-label`.
2. **Sidebar** (260 px, `#16181D`): header "Calculato" + pill "3 services"; section **History · this browser**
   (existing local history, monospace rows `expr … result`); section **Saved · server** (the server list,
   rows with Edit/Delete actions, the create form, all three states); footer card **Status** with a dot per
   service (Frontend / Backend / AI service), from `/api/health` and `/api/ai/...` reachability.
3. **Main** (flex): top bar with `<h1>` "Calculator", muted subtitle "Tap the keys or ask the bot in words",
   right-aligned pill "Backend online"/"Backend offline". Below, a wrapping row: **Calculator card**
   (basis 300 px, radius 20) and **Chat panel** "Ask the bot" (flex 1, min 260 px).
4. **X-ray inspector** (320 px, `#0B0D10`), only when X-ray is on (see Phase 22).

### Mobile (< 768 px)
Rail becomes a bottom tab bar; Sidebar and Main stack; the inspector becomes a full-width section under Main.

### Tokens (replace the current palette in `styles.css`; keep the token approach)
| Token | Value | Use |
| --- | --- | --- |
| canvas | `#0F1115` | page background |
| surface | `#16181D` | sidebar, cards |
| raised | `#1E2128` | buttons, inputs, bubbles |
| hover | `#262A33` | hover, user bubble, operator keys |
| deep | `#0B0D10` | rail, inspector |
| line | `#2A2E37` | borders, input outlines |
| text | `#E6E8EE` | primary text |
| text-2 | `#C9CDD6` | list text |
| muted | `#9AA0AC` | secondary text (passes 4.5:1 on surface) |
| accent | `#6A5AE0` | the ONE filled action per area (=, Save, Send), white text |
| accent-text | `#B8B0FF` | operator key text, links, highlighted results |
| success | `#3DDC97` | online dots, X-ray outlines/tags |
| warning | `#F5B94A` | "not understood" (422) bot replies |
| danger | `#F2555A` | error banner button; banner bg `#3A1D22`, text `#FFC9CB` |
Fonts: **Inter** (UI) and **JetBrains Mono** (numbers, expressions, X-ray). Load from Google Fonts with
system fallbacks; the app must still look fine offline (PWA). Radii 8/10/12/20. Rule: one accent-filled
control per area; everything else greys.

### Calculator card
Display: dark well (`#0F1115`, radius 14), right-aligned; small muted expression line, big mono result (44 px).
Keypad: 4-column grid, gap 8, keys 52 px tall radius 12. Function keys (AC/DEL/%/±) muted, operators on
`hover` with `accent-text`, `=` accent-filled. Keep all existing behaviour (parser, keyboard, precision prefs).

### Chat panel ("Ask the bot") — replaces the old "Ask in words" form
- Header "Ask the bot" + one-line hint. Message list (in memory for this session; newest at the bottom,
  auto-scroll). Composer at the bottom: input labelled **Your question** (visually hidden label is fine),
  placeholder "Ask in words, e.g. divide 144 by 12", send button with accessible name **Ask** (icon + name).
- User message: right-aligned bubble on `hover`. Bot message: avatar circle (accent) + "Calc bot" + BOT pill,
  bubble on `raised`.
  - 200 → text "<a> <op> <b> = <result>" (keep the existing explanation text the tests expect, e.g.
    `15% of 80 = 0.15 × 80 = 12`) plus buttons **Save** (accent) and **Edit numbers** (fills the create form).
    After saving: "Saved to your calculations." and the Saved list refreshes.
  - 422 → warning-coloured text with the AI's message.
  - 503 / network → `role="alert"` bubble "AI assistant unavailable, you can still save calculations
    manually." + **Retry**; the typed text stays in the composer.

### States (Saved list; same look anywhere data loads)
- **Loading**: 4 skeleton rows (raised bars, varying widths), list `aria-busy="true"`, actions disabled.
  Respect `prefers-reduced-motion` (no shimmer animation then).
- **Empty**: icon tile, "No saved calculations yet.", one line of help, button "Save your first calculation".
- **Error**: thin banner at the top of the panel, `role="alert"`, danger tint, "Can't reach the server.
  Your input is kept." + **Retry**. The form keeps its values.

## PHASES

### Phase 17 — Sync with main and commit the pending docs  ← NEXT
- `git fetch origin`, then create `autorun/redesign` from `origin/main`, carrying the uncommitted work
  (README evidence table, `AGENTS.md`, `CLAUDE.md`, `docs/AUTORUN_PLAN.md`). If switching conflicts,
  stash, switch, pop, and resolve keeping both sides; log it.
- Commit them first: `docs: OSS evidence table, AGENTS.md handbook, archived run plan`.
- Do NOT commit `.claude/` or `*.code-workspace` (add both to `.gitignore` in this commit).
Verify: `git log` shows the docs commit on top of `origin/main`; working tree clean except ignored files.

### Phase 18 — Design tokens and fonts
Files: `frontend/src/styles.css`, `frontend/index.html`
- Replace colour tokens with the table above; add font tokens; keep existing token names where components
  use them, or rename consistently.
Verify: `npm test`, `npm run build`, `npm run e2e` green; quick visual check described in the log.

### Phase 19 — App shell: Rail, Sidebar, Main
Files: new `frontend/src/layout/Rail.jsx`, `Sidebar.jsx`, `TopBar.jsx`, `ServiceStatus.jsx`; `main.jsx`;
`SavedCalculations.jsx` (moved into the sidebar, logic unchanged); `styles.css`
- Split `main.jsx` so `App` only composes regions; calculator logic stays where it is or moves to
  `Calculator.jsx` (log the choice).
- `ServiceStatus` polls `/api/health` every 15 s (and on focus); AI status = last `/api/ai/parse` outcome or
  "unknown" (no extra AI endpoint calls from the browser).
- Mobile layout per spec.
Verify: all tests green; keyboard navigation reaches every control; e2e unchanged or updated with a log entry.

### Phase 20 — Chat-style Ask the bot
Files: `frontend/src/AskAi.jsx` (or `ChatPanel.jsx` + small `Message.jsx`), `styles.css`, e2e as needed
- Per spec. Keep `parseText` / `createCalculation` from `api.js`. Keep draft-preservation behaviour.
Verify: unit + e2e (happy path, 422, AI down + Retry) green.

### Phase 21 — States restyle
Files: `SavedCalculations.jsx`, `styles.css`
- Loading / Empty / Error exactly per spec; reduced-motion respected.
Verify: e2e for empty state, load failure + Retry, server down keeps form values — green.

### Phase 22 — X-ray learning layer
Goal: make the invisible parts of a frontend visible — which component is which, its current state, and
every call to the server.
Files: new `frontend/src/xray/xrayStore.js` (+ `xrayStore.test.js`), `frontend/src/xray/XrayPanel.jsx`,
`frontend/src/xray/useXrayState.js`; small hooks in `api.js`, `analytics.js`, components; `styles.css`
- **Store** (plain JS, no library): `subscribe(fn)`, `logRequest({method, path, status, ms, at})` (keep last
  30), `reportState(component, state, detail?)`, `logEvent(name, props)`, `isOn()/setOn(bool)` persisted in
  `localStorage` (try/catch).
- **api.js**: wrap the single fetch helper to time each call and `logRequest` it (also network errors as
  status `ERR`, timeouts as `TIMEOUT`). No change to return values.
- **analytics.js**: every `track()` also calls `logEvent` (even when PostHog has no key).
- **Components** call `useXrayState('SavedCalculations', state)` etc.: `Calculator` (idle/typing/error),
  `History` (n items), `SavedCalculations` (loading/ready/empty/error), `AskAi` (ready/asking/error).
- **Outlines**: root gets class `xray-on`; each region has `data-component="Name"`; CSS draws a 2 px dashed
  `success` outline and a small mono tag `<Name> state` (tag text from the store, not hard-coded).
- **XrayPanel** (inspector region): sections *Components and state*, *Network* (method, path, status
  coloured by class 2xx/4xx/5xx/ERR, ms), *Analytics events*, and a tip "Stop the ai-service and ask again:
  a 503 appears here, and saving still works."
- Rail toggle: `aria-pressed`, label "X-ray mode"; keyboard shortcut not required (no global keydown that
  could clash with the calculator).
- Zero cost when off: no polling, panel not rendered.
Verify: store unit tests; e2e: toggle on → panel visible → a Save shows `POST /api/calculations 201` in
Network → toggle off hides it; all other tests green.

### Phase 23 — Responsive and accessibility pass
- Check 390 px, 768 px and 1280 px widths with Playwright screenshots (store them under
  `docs/screenshots/redesign-*.png`); fix overflow; contrast ≥ 4.5:1 for text; focus rings visible;
  touch targets ≥ 44 px.
Verify: screenshots exist; e2e green on desktop + mobile projects.

### Phase 24 — Docs, regression, report
Files: `README.md`, `AGENTS.md`, `docs/AUTORUN_LOG.md`, screenshot in README
- README: replace the old screenshot; add a short "Design and X-ray mode" section (what X-ray shows and how
  to demo it: stop ai-service, watch the 503).
- AGENTS.md: update Status, repo layout (new folders), and add any new gotcha.
- Full regression: backend + ai-service pytest/ruff, frontend unit/build/e2e, Compose smoke from a clean clone.
- Final report in the Run 3 log; tag `redesign-ready`. Then stop. The owner pushes, opens the PR and merges;
  the merge redeploys Vercel through the mirror.

## Out of scope for Run 3
Backend or ai-service behaviour changes; new API endpoints; auth; light theme; pushing/merging; anything
that needs a key to run locally.
