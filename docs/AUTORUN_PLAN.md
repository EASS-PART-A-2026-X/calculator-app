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
   - (Since 2026-12-15: when a run's final report and tag are committed, the Publish step runs automatically,
     AGENTS.md section 6b. During the phases themselves, never push or merge. Never ask the owner questions:
     decide, log a decision, continue; AGENTS.md rule 5.)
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

---

# RUN 4 — Security hardening  (phases 25–31)

> Added 2026-12-14 after a security review of the live site. The AUTONOMOUS RUN MODE rules above still hold.
> Backend and ai-service changes ARE in scope this time (Run 3's "Out of scope" list does not apply to Run 4).

## Why: review findings (verified on the live site, 2026-12-14)

| # | Finding | Severity | Fixed in |
| --- | --- | --- | --- |
| F1 | No ownership: anyone can list, edit and delete every saved calculation (through the web app's `/api` and the direct API host) | High | 28, 29 |
| F2 | No cap on rows: a script can fill the free Supabase database | Medium | 28 |
| F3 | The cloud ai-service answers `/parse` without the internal token (`AI_SERVICE_TOKEN` not set in Vercel) | Medium | Owner (Vercel); documented in 31 |
| F4 | `/docs`, `/redoc`, `/openapi.json` are public on both cloud services (a ready "Try it out" for DELETE) | Medium-low | 26, 27 |
| F5 | No security headers on the web app (only Vercel's default HSTS) | Medium-low | 30 |
| F6 | The backend's 503 detail echoes the upstream error (e.g. "AI service answered 401: ...") | Low | 26 |
| F7 | PostHog autocapture sends the text of clicked elements (e.g. "Delete 12 × 3 …"); AGENTS.md 5.4 wrongly says "no typed text" | Low | 29, 31 |
| F8 | ai-service output: `explanation` is unbounded and `a`/`b` may be NaN/inf (with a real LLM this becomes a 500) | Low | 27 |
| F9 | The list endpoint returns at most 100 rows and the UI has no paging | Gap | 28 (cap = 100 per browser) |

Checked and fine, no action: no secrets anywhere in git history; `npm audit --omit=dev` 0 and `pip-audit` 0 known
vulnerabilities; CI uses `pull_request` with read-only permissions; no `dangerouslySetInnerHTML` / `innerHTML` / `eval`;
CORS: no `Access-Control-Allow-Origin` and preflight answers 405, so other websites cannot call the API from a browser;
Supabase security advisor shows 0 issues and the Data API is disabled for table `calculation`; PostHog session recording
is not loaded; `MIRROR_TOKEN` expires after Feb 2027.

## Run 4 rules (on top of AUTONOMOUS RUN MODE)
- **Read `AGENTS.md` first.** Follow its rule 6 for anything written in Hebrew.
- **Branch:** `security/hardening` from the latest `origin/main` (Phase 25). One commit per phase, message
  `phase N: <summary>`. At the end, local tag `security-ready`, then the Publish step runs automatically
  (AGENTS.md 6b; it pushes the tag too). No pushing or merging before that.
- **Log:** append `# Run 4 — Security hardening` at the END of `docs/AUTORUN_LOG.md` with the same sub-structure:
  `R4.1 Status` (table, phases 25–31), `R4.2 Decision log` (numbering continues at **D-28**), `R4.3 Needs human`,
  `R4.4 Action log`, `R4.5 Final report`. Resume from the first phase that is not `DONE`.
- **Decisions are logged while you work, not at the end.** Whenever you choose between options, pick a value
  (a limit, a status code, a header, a name), deviate from this plan, or change or delete an existing test assertion,
  write the D-entry *before* that phase's commit, in this format:
  ```
  ### D-NN · Phase N · <short title>
  - Context: what forced the choice.
  - Options: the 2–3 options considered.
  - Choice: what was done (file and function).
  - Why: one or two sentences.
  - To change later: how (env var, one-line change, which test).
  ```
  Each phase's Action log entry lists: files touched, its D-numbers, test commands and their results (counts).
- **Course constraints that must stay true after every phase** (same as Run 3): Compose from a clean clone with no
  keys, all CRUD from the browser on :8501; EX2 behaviours (4 CRUD ops in the UI, Loading/Empty/Error, Retry, typed
  input kept); AI down → friendly message and CRUD keeps working. **New: the API must stay usable from curl and
  Swagger with no extra header** (graders may test EX1 that way). The CI smoke steps in `ci.yml` must pass unchanged.
- **Keep the accessible names** listed in the Run 3 rules. No new runtime dependencies (Python or npm): no auth
  library, no rate-limit library.
- **Explainable code:** the owner defends every line on 2027-01-11. Small functions, a short "why" comment on each
  security control.
- **Never touch cloud settings** (Vercel, Supabase, GitHub, PostHog) and never print, log or commit a secret.
- **GitHub Actions may not run** (the course org's minutes ran out on 2026-12-14). The local regression in Phase 31
  is the evidence the owner merges on, so paste exact commands and counts into the Action log and final report.

## Design decisions already made (don't relitigate; log a D-entry only if forced to deviate)
1. **Per-browser ownership, no login.**
   - The browser creates a random UUID v4 once, keeps it in `localStorage` key `calculato.clientId`, and sends it as
     header `X-Client-Id` on every `/api` call made through `request()`.
   - Backend: the header is **optional**. Present → must be a UUID v4 (any case, normalised to lowercase), otherwise
     400 `"Invalid X-Client-Id header."`. Absent → owner is `"public"`: one shared bucket, exactly the old behaviour
     (used by curl, Swagger, the CI smoke steps and `scripts/*.ps1`).
   - Every `/calculations` route filters by owner. Another owner's row answers 404, the same as a missing row
     (don't reveal that it exists).
   - The id is a bearer secret, not authentication: whoever knows it owns the rows. Say so in the docs.
2. **Caps:** at most 100 rows per owner (env `MAX_ROWS_PER_OWNER`, default 100) → 409 with a clear detail
   (e.g. "Limit reached: up to 100 saved calculations. Delete some first."); at most 10,000 rows in total
   (env `MAX_ROWS_TOTAL`, default 10000) → 503 `"Storage limit reached."`. Checked on create only.
   100 equals the list limit, so the UI always shows all of a browser's rows (fixes F9).
3. **Schema change without Alembic.** `init_db` upgrades an existing table in place, idempotently:
   - Postgres: `ALTER TABLE calculation ADD COLUMN IF NOT EXISTS owner_id VARCHAR(36) NOT NULL DEFAULT 'public'`
     (safe when two cold starts run it at the same time).
   - SQLite: read the columns first (SQLAlchemy `inspect`), then the same ALTER without `IF NOT EXISTS`.
   - Then `CREATE INDEX IF NOT EXISTS ix_calculation_owner_id ON calculation (owner_id)`.
   - Rows saved before Run 4 land in the `public` bucket. New databases get the column from the model.
4. **API docs switch**, same logic copied into both services (don't create a shared package): env `API_DOCS` =
   `on` | `off`. When unset: `off` if env `VERCEL` is set (Vercel sets it on its deployments), otherwise `on`
   (local, Compose, CI, the grader). Off → `FastAPI(docs_url=None, redoc_url=None, openapi_url=None)`.
5. **Quiet 503:** the backend's AI 503 detail becomes exactly `"AI assistant unavailable. Try again later."`; the real
   reason goes to the server log (`logging.getLogger(__name__).warning(...)`). The 422 path (`AIRejected`) keeps the
   parser's message: that is user-facing help.
6. **ai-service output limits:** `explanation` max 300 characters; `a` and `b` finite (`Field(allow_inf_nan=False)`
   or a validator). A violation is a model failure and must end in the existing 422 path, never a 500.
7. **Security headers**, the same set in `frontend/vercel.json` (source `/(.*)`) and `frontend/nginx.conf`.
   nginx gotcha: a `location` that has its own `add_header` (e.g. `/sw.js`) drops the server-level ones, so repeat
   them there or use an `include` file; log the choice.
   - `X-Content-Type-Options: nosniff`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `X-Frame-Options: DENY`
   - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
   - `Content-Security-Policy-Report-Only` (report-only on purpose: PostHog can only be checked on the live site):
     `default-src 'self'; script-src 'self' https://eu-assets.i.posthog.com; connect-src 'self' https://eu.i.posthog.com https://eu-assets.i.posthog.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; worker-src 'self' blob:; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`
     (`'unsafe-inline'` for styles only, because React `style={...}` attributes need it.)
   - No HSTS in nginx (local is plain http; Vercel already sends HSTS).
8. **PostHog privacy:** keep `autocapture` and `capture_pageview`; add `mask_all_text: true`,
   `mask_all_element_attributes: true`, `disable_session_recording: true`, `persistence: "localStorage"` (no cookie).
   Never send the client id to PostHog.

## PHASES

### Phase 25 — Preconditions, branch, plan commit
- `git fetch origin`. Run 3 must already be merged: `git branch -r --contains autorun/redesign` must list
  `origin/main`. (Don't use `git merge-base`: the local settings deny `git merge*` commands.)
  If it is not merged: mark 25 `BLOCKED (Run 3 PR not merged yet)` in a new Run 4 log section and stop.
- Fixes batch 1 must be merged too: on `origin/main`, `docs/FIXES.md` shows FIX-01 to FIX-04 as `DONE`.
  If not: mark 25 `BLOCKED (fixes batch 1 not merged yet)` and stop.
- `git switch -c security/hardening origin/main`. If `CLAUDE.md`, `AGENTS.md`, `docs/AUTORUN_PLAN.md` or
  `docs/AUTORUN_LOG.md` have uncommitted changes they come along; if switching conflicts, stash, switch, pop and
  resolve keeping both sides (log it). Commit them first: `docs: Run 4 plan (security hardening)`.
- Create the Run 4 log skeleton (status table 25–31, empty sections).
Verify: `git log --oneline -3` shows the branch on top of `origin/main`; working tree clean except ignored files.

### Phase 26 — Backend: docs switch and quiet 503
Files: `backend/app/main.py` (a small helper for the switch), `backend/tests/`.
- Decision 4 in `create_app` (add a `docs: bool | None = None` parameter so tests don't need env juggling).
- Decision 5.
- Tests: docs on by default (`/docs`, `/openapi.json` 200); off with `API_DOCS=off` and with `VERCEL=1` (404 on
  `/docs`, `/redoc`, `/openapi.json`); `API_DOCS=on` wins over `VERCEL=1`; the 503 detail is the fixed text and does
  not contain the upstream message; the existing `test_ai.py` assertion still passes.
Verify: in `backend/`: `uv run pytest -q`, `uv run ruff check .`, `uv run ruff format --check .`.

### Phase 27 — AI service: docs switch and output limits  ← NEXT
Files: `ai-service/app/main.py`, `ai-service/app/schemas.py`, `ai-service/tests/test_parse.py`.
- Decision 4 (same three cases) and decision 6.
- Tests: a `FunctionModel` that returns NaN, inf, or a 301-character explanation ends in 422, not 500; the internal
  token tests still pass unchanged.
Verify: `uv run pytest -q`, ruff check + format, and `uv run python ../evals/run_evals.py` (the score must not drop).

### Phase 28 — Backend: per-browser ownership and row caps
Files: `backend/app/models.py`, `backend/app/db.py`, `backend/app/main.py`, new `backend/tests/test_ownership.py`,
`backend/README.md` (API section: the optional header, 400/404/409/503).
- Model: `owner_id: str = Field(max_length=36, index=True)` on `Calculation` only. Not in `CalculationCreate`,
  `CalculationUpdate` or `CalculationPublic`: the client never sends or sees it in a body.
- A dependency (e.g. `get_owner`) implements decision 1 and is used by every `/calculations` route;
  `get_or_404` receives the owner. `/ai/parse` and `/health` don't need it.
- Decision 2 in create (`select(func.count())`, one query per cap). Decision 3 in `init_db`.
- Tests, one behaviour each:
  - owner A creates; owner B lists → empty; B's GET / PATCH / DELETE on A's id → 404; A still sees the row.
  - no header → public bucket; rows created with a header are invisible without it, and the reverse.
  - invalid header (`abc`, a 36-character non-UUID, a UUID v1) → 400 on list, create, get, patch and delete;
    an uppercase v4 is accepted and treated as the same owner as its lowercase form.
  - per-owner cap (set a small cap in the test, e.g. 3): the 4th create → 409; after one delete, create works again.
  - total cap (small value) → 503 with the fixed detail.
  - upgrade: a SQLite file with the old table (no `owner_id`) and one row, created with raw SQL; start the app →
    the row is in the public bucket, new rows work; running `init_db` twice is fine.
- Read `ci.yml` smoke steps and `scripts/*.ps1`: they send no header, so they must keep working unchanged.
Verify: pytest, ruff check + format.

### Phase 29 — Frontend: client id, PostHog privacy, one UI line
Files: new `frontend/src/clientId.js` + `clientId.test.js`, `api.js`, `api.test.js`, `analytics.js`,
`analytics.test.js`, `SavedCalculations.jsx`, `i18n.js` (if that is where UI strings live), `frontend/e2e/`.
- `getClientId(storage)`: read `calculato.clientId`; if missing or not a UUID v4, create one with
  `crypto.randomUUID()` when it exists, else build a v4 from `crypto.getRandomValues` (a plain-http LAN address is not
  a secure context, so `randomUUID` is missing there); store it. If storage throws (private mode), keep one in-memory
  id for the page's life.
- `request()` sends `X-Client-Id` on every call (today headers are set only when there is a body; merge with the
  JSON `Content-Type`). `checkHealth()` doesn't need it.
- Saved panel: one muted help line, e.g. "Saved calculations belong to this browser." (translated the same way as
  the other UI strings). No accessible-name changes.
- Decision 8 in `analytics.js`; update its test.
- Unit tests: the id is stable across calls; valid v4 format; replaced when the stored value is junk; works when
  storage throws; the `getRandomValues` fallback; `request()` sends the header on GET, POST, PATCH, DELETE.
- e2e: new `privacy.spec.js`: browser context A saves a calculation; a fresh context B shows
  `No saved calculations yet.`; A still shows its row after a reload. Fix any existing e2e that seeds rows through
  the API without the page's id (log a D-entry for each changed assertion).
- Update `npm test` globs only if you add a test in a new folder (AGENTS.md gotcha).
Verify: `npm test`, `npm run build`, `npm run e2e` (desktop + mobile).

### Phase 30 — Security headers
Files: `frontend/vercel.json`, `frontend/nginx.conf`.
- Decision 7. Keep the existing `/sw.js` Cache-Control header in both files.
- `npm run e2e` uses `vite preview`, which reads neither file, so verify against Compose:
  - `node -e "JSON.parse(require('fs').readFileSync('frontend/vercel.json','utf8'))"` (valid JSON).
  - `docker compose up --build --wait`; `curl -sI` on `http://127.0.0.1:8501/`, `/sw.js` and `/api/health` shows the
    four headers plus the CSP report-only header (and `/sw.js` keeps its Cache-Control).
  - A one-off Playwright script (not added to `npm run e2e`): open `http://127.0.0.1:8501`, type a calculation, save
    it, toggle X-ray, collect console messages. Expect **zero** Content-Security-Policy reports and loaded fonts.
    Paste the result into the Action log.
  - `docker compose down -v`.
Verify: as above.

### Phase 31 — Docs, regression, report
Files: new `docs/SECURITY.md`, `README.md`, `AGENTS.md`, `CLAUDE.md`, `docs/AUTORUN_LOG.md`.
- `docs/SECURITY.md` (English, short):
  1. What we protect and from whom (saved rows, database and Vercel quotas, the AI service; random scripts,
     curious classmates).
  2. Findings F1–F9 with their status (fixed in which phase/commit, owner action, or accepted limitation).
  3. How each control works, with file and function names.
  4. How to verify: local commands, and live checks (`/docs` 404 on both cloud hosts, headers on the web app,
     two browsers don't see each other's rows, AI `/parse` answers 401 without the token once it is set).
  5. Known limitations: no accounts (the client id is a bearer secret; clearing site data loses access to the rows);
     no per-IP rate limiting (serverless instances share no memory; it would need Vercel Firewall or Redis); CSP is
     report-only until the live check; no PostHog consent banner; the `public` bucket is shared by design.
  6. Owner actions in the cloud: `AI_SERVICE_TOKEN` (set it in `oriko9-calc-api` first, then `oriko9-calc-ai`,
     redeploy both), optional `API_DOCS`.
  7. `## הסבר בעברית` — 12–20 lines for the oral defense, each control in plain words; every line starts with a
     Hebrew word (AGENTS.md rule 6).
- README: a short "Security" section (5–8 lines) that links to `docs/SECURITY.md`.
- AGENTS.md: Status and Open tasks; 5.3 (token); fix the 5.4 PostHog wording; a rule that every `/api` call goes
  through `request()` (so `X-Client-Id` is always sent); new gotchas (nginx `add_header` inheritance, `VERCEL`
  decides the docs switch, the in-place upgrade in `init_db`).
- CLAUDE.md: mark Run 4 complete.
- Full regression: backend and ai-service pytest + ruff; evals; frontend `npm test`, build, `npm run e2e`; Compose
  from a clean clone of `security/hardening` with the `ci.yml` smoke steps (no header) plus two curl calls with
  different `X-Client-Id` values proving isolation; then `docker compose down -v` and remove the temp clone.
- Final report (R4.5): one row per finding with its result, test counts before → after, the D-entries one line each,
  and Needs human. Tag `security-ready`. Then run the Publish step (AGENTS.md 6b) and stop.

## Needs human after Run 4 (copy into R4.3)
1. Nothing to publish by hand: the Publish step ran (see `### Published` in the Run 4 log and the PR comment).
   If it stopped (a red check, `gh` missing), finish what Needs human says.
2. Live check with the reviewing agent: `/docs` 404 on both API hosts, headers on the web app, console free of CSP
   reports with PostHog loaded, two browsers isolated, AI parse still works, PostHog events still arrive.
3. Then a tiny follow-up branch switches the CSP header from Report-Only to enforcing.

## Out of scope for Run 4
Login or accounts; rate-limit libraries or Redis; Vercel Firewall; a cookie/consent banner; changing any cloud
setting; pushing or merging before the final Publish step; enforcing the CSP; endpoints or UI changes beyond the ones above.
