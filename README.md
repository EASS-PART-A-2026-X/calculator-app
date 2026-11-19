# Calculator App

A fast, installable calculator with a React/Vite frontend and an optional FastAPI backend.

![Calculator UI](docs/screenshot.png)

## Features

- Arithmetic with correct precedence, parentheses, decimals, percentages (`%`) and sign toggle (`±`)
- Safe parser, with no `eval`
- Full keyboard support: digits and operators, `Enter` to calculate, `Backspace` to delete, `Esc` to clear
- History of your last five results, kept across reloads
- Preferences for precision, notation (auto, fixed, scientific), language (English, German), compact keypad and touch feedback
- Installable PWA that works offline
- Respects reduced-motion, high-contrast and forced-colors settings
- Error boundary with a recovery screen if the UI crashes

The frontend calculates entirely in the browser and does not need the backend.

## Project layout

| Path | Purpose |
| --- | --- |
| `frontend/` | React UI, expression engine, unit tests (`src/*.test.js`), Playwright e2e tests (`e2e/`) |
| `backend/` | FastAPI CRUD API for saved calculations, persisted in SQLite (see [backend/README.md](backend/README.md)) |
| `Dockerfile` | Production frontend image (nginx) |
| `backend/Dockerfile` | Backend image (python-slim, uv, Uvicorn) |
| `scripts/` | Validation and container smoke-test scripts |
| `.github/workflows/ci.yml` | CI: frontend tests and build, backend tests, container smoke tests |

## Run locally

```powershell
cd frontend
npm install
npm run dev
```

Backend (optional):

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

# Backend
cd backend
uv run pytest

# Everything, from the repository root
.\scripts\validate.ps1
```

Container smoke tests: `.\scripts\integration.ps1` (frontend) and `.\scripts\backend-integration.ps1` (backend).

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
- Frontend: 20 unit tests (`npm test`), a production build, and 6 Playwright e2e tests on desktop and mobile (`npm run e2e`), all passing.
- Backend: 33 pytest tests, all passing (`cd backend; uv run pytest -q`).
- GitHub Actions CI is green on `main`.
- `git status` is clean and local `main` matches `origin/main`.
- The git log and issue list were reviewed by hand, and 0 issues remain open.
- I manually reviewed the git diff, inspected the implemented features and CI fixes, and verified the local test suite results.
