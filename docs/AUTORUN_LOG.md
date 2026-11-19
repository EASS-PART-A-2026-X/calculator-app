# Autorun log — EX2 + EX3

Written by Claude Code while it runs unattended. Read top to bottom: status first, then the
decisions and the human to-do list, then the detailed action log.

## 1. Status

| Phase | Title | Status | Commit | Notes |
| --- | --- | --- | --- | --- |
| 0 | Close EX1 gaps | DONE | see git log | Docker Desktop had to be started manually |
| 1 | API client module | DONE | see git log |  |
| 2 | Saved calculations panel | TODO | | |
| 3 | Playwright UI tests | TODO | | |
| 4 | EX2 CI + docs (tag `ex2-complete`) | TODO | | |
| 5 | ai-service (Pydantic AI) | TODO | | |
| 6 | Backend ↔ AI integration | TODO | | |
| 7 | Frontend "Ask in words" | TODO | | |
| 8 | Docker Compose | TODO | | |
| 9 | Evals | TODO | | |
| 10 | Full CI | TODO | | |
| 11 | Runbook + clean clone + report (tag `ex3-complete`) | TODO | | |

Status values: `TODO` · `IN PROGRESS` · `DONE` · `BLOCKED` · `PARTIAL` (done, with a logged gap)

## 2. Decision log
One entry per decision that wasn't spelled out in CLAUDE.md, or per deviation from the plan.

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

## 5. Final report
_Filled in at the end: what was delivered, the requirement → evidence table, known gaps,
and how to demo in one minute._
