# AGENTS.md — calculator-app (EASS course product)

Read this first. It is the single source of truth for any AI agent working on this repo
(Claude Code, Copilot, Cursor, Codex...). Keep it up to date when something important changes.

Owner: Ori (GitHub `oriko9`). Course: EASS, HIT, semester A 2026–27, lecturer Yossi Eliaz.
Final demo + oral defense: **Mon 2027-01-11**. The owner must be able to explain every line,
so keep code simple and small. Prefer clarity over cleverness.

---

## 1. Status (updated 2026-12-15)

| Item | Status |
| --- | --- |
| EX1 backend | Submitted 2026-11-05 |
| EX2 frontend | Submitted 2026-11-24 (tag `ex2-complete`) |
| EX3 full product | Code complete on `main` (tag `ex3-complete`, later commits on top). Submit in Discord `#submit-ex3` by 2027-01-11 |
| Free cloud deployment | **Live**: https://oriko9-calc-web.vercel.app (since 2026-11-25) |
| PostHog analytics | Live since 2026-11-30, events verified |
| Redesign + X-ray (Run 3) | Merged 2026-12-14 (PR #43, `ac686a2`), live |
| Fixes batch 1 (layout) | Merged 2026-12-15 (PR #44, `2ccc0e1`), live, checked by the reviewing agent |
| Fixes batch 2 (tooltip, display height) | Merged 2026-12-15 (PR #46, `7ebf38b`), live, checked by the reviewing agent; FIX-06 blocked |
| Fixes batch 3 (CI minutes, FIX-09) | CI runs only on PRs and `main` pushes, skips docs-only changes; mirror job only in the course repo. Merged in PR #47, live after the mirror |
| Fixes batch 4 (FIX-05, FIX-10) | Status card sticks to the window bottom on wide screens; CSP enforced after the live check. Merged in PR #50 (2026-12-20), live after the mirror |
| Fixes batch 5 (FIX-11) | The Status card stops sticking while a saved row is edited. Merged in PR #51 (2026-12-24), live after the mirror |
| GitHub Actions (course org) | Jobs did not start 2026-12-14 to 2026-12-17 (minutes of a private repo). Fixed on 2026-12-17 by making the course repo and the mirror public (public repos use no Actions minutes); every run since is green. The mirror stays a second source of CI evidence |
| Security hardening (Run 4) | Phases 25–31 done on `security/hardening`, tag `security-ready`: per-browser ownership, row caps, docs off in the cloud, quiet 503, AI output limits, security headers (CSP enforced since FIX-10), PostHog masking. Merged in PR #48 (2026-12-17), live after the mirror. Details: `docs/SECURITY.md` |
| OSS requirement (3 merged PRs, >10k stars) | **Done** (symfony #68289, filament #21101, memos #6635). Evidence table in README; posted in Discord |

### Open tasks
0. **Fixes batch 5 (FIX-11) is done** (after batch 4: FIX-05, FIX-10). FIX-06 is BLOCKED (cannot reproduce); no item is OPEN or PARKED.
0b. **Run 4 (security hardening) is done** (see the status table). `AI_SERVICE_TOKEN` is set in
   both Vercel projects (2026-12-17, finding F3 fixed). The live check in `docs/SECURITY.md` section 4 passed on
   2026-12-17 (docs 404, headers, console with PostHog, two browsers, token), and FIX-10 enforces the CSP.
0c. **EX3 is submitted** (2026-12-24, `#submit-ex3`): release `v1.0.0` on `20a6072`, demo video https://youtu.be/oSEqR0YTUNk, live site.
0d. **Fixes batch 5 (FIX-11):** the sticky Status card no longer covers an open edit form. Merged in PR #51, live after the mirror.
1. Done: `AI_SERVICE_TOKEN` is set in Vercel (see 5.3), so only the backend can call the AI service.
2. Before the demo: open the Supabase dashboard so the free project is not paused (it pauses after 7 idle days).
3. Oral-defense prep: walkthrough of every file, plus a dry run of the grader's clean-clone check.
4. Submit EX3 in Discord `#submit-ex3`.

---

## 2. Architecture

Three independent services. Calls go one way only: **frontend → backend → ai-service**.

| Service | Tech | Local port | Responsibility |
| --- | --- | --- | --- |
| frontend | React 18 + Vite, served by nginx (non-root) | 8501 | UI, Loading/Empty/Error states. Calls only `/api/...` (same origin). Never touches the DB |
| backend | FastAPI + SQLModel | 8000 | The only owner of the data. CRUD on `/calculations` (per browser, header `X-Client-Id`), `/health`, `/ai/parse`. 400 bad id, 409/503 row caps, 422 bad input, 404 missing or not yours, **503 when the AI fails** |
| ai-service | FastAPI + Pydantic AI | 8001 | Agent with a tool + structured output. Text → `{operation, a, b, explanation}`. Default model: offline rule parser (`FunctionModel`), so no key is needed |

### Local / grader setup (what the course checks)
`docker compose up --build --wait` → open http://localhost:8501. SQLite in a named volume, offline AI model,
**no keys at all**. This must keep working from a clean clone. Never break it.

### Cloud setup (free)
Same code, switched on only by environment variables:

```
browser → oriko9-calc-web (Vercel, static Vite build; rewrites /api/* → backend)
        → oriko9-calc-api (Vercel Python function, fra1) → Supabase Postgres (Frankfurt, transaction pooler :6543)
                                                       → oriko9-calc-ai (Vercel Python function, fra1)
```

---

## 3. Repo layout

| Path | What |
| --- | --- |
| `frontend/` | React UI. `src/main.jsx` (App composes regions), `src/layout/` (Rail, Sidebar, TopBar, ServiceStatus, health polling), `src/Calculator.jsx`, `src/SavedCalculations.jsx` (CRUD panel, in the sidebar), `src/AskAi.jsx` + `src/Message.jsx` (chat), `src/xray/` (X-ray store, hook, inspector panel), `src/api.js` (fetch client, `ApiError` kinds, logs every call to X-ray), `src/analytics.js` (PostHog, no-op without key; also feeds X-ray). Unit tests `src/*.test.js` and `src/xray/*.test.js`, Playwright `e2e/` |
| `backend/` | `app/main.py` (routes, `create_app`), `app/models.py` (schemas), `app/db.py` (SQLite or Postgres from `DATABASE_URL`), `app/ai_client.py` (timeout, retry, 503 mapping). Tests in `tests/` |
| `ai-service/` | `app/agent.py` (model selection), `app/offline.py` (rule parser + tool), `app/main.py` (`/parse`, error mapping, optional token check) |
| `evals/` | Dataset, runner, measured results (26/28 offline) |
| `compose.yaml`, `.env.example` | Local 3-service stack |
| `*/vercel.json`, `backend/index.py`, `ai-service/index.py` | Vercel config and entrypoints |
| `.github/workflows/ci.yml` | lint, unit, ai-service + evals, e2e, compose-integration |
| `.github/workflows/mirror.yml` | Copies every push on `main` to the personal repo (see 5.1) |
| `docs/DEPLOYMENT.md` | Step-by-step cloud setup |
| `docs/SECURITY.md` | Run 4: findings F1–F9, how each control works, how to verify, limitations, Hebrew summary |
| `docs/AUTORUN_LOG.md` | Full log of the autonomous runs: every step, decision (D-01…D-11) and check |
| `docs/AUTORUN_PLAN.md` | The phase plan those runs followed (phases 0–16) |

---

## 4. Commands

```powershell
# whole stack, like the grader
docker compose up --build --wait
docker compose stop ai-service      # AI outage demo: Ask shows a friendly message, CRUD still works
docker compose down                 # add -v to wipe data

# per service
cd backend;    uv sync; uv run pytest -q; uv run ruff check .; uv run ruff format --check .
cd ai-service; uv sync; uv run pytest -q; uv run ruff check .
cd ai-service; uv run python ../evals/run_evals.py
cd frontend;   npm install; npm test; npm run build; npm run e2e
.\scripts\validate.ps1              # everything
```

---

## 5. Deployment details

### 5.1 Repos and the mirror
- Course repo (source of truth, submissions): `EASS-PART-A-2026-X/calculator-app` (private, org).
- Vercel Hobby cannot deploy private **org** repos, so `.github/workflows/mirror.yml` force-pushes `main`
  to the personal private repo `oriko9/calculator-app`. Vercel deploys from there.
- Secret `MIRROR_TOKEN` (course repo → Settings → Secrets → Actions): a fine-grained PAT limited to
  `oriko9/calculator-app`, permissions **Contents: read/write** and **Workflows: read/write**, expires after Feb 2027.
- Never edit the personal repo directly: every push overwrites it.

### 5.2 Vercel projects (team `shugga`, Hobby)
| Project | Root dir | Env vars (names only, values live in Vercel) |
| --- | --- | --- |
| `oriko9-calc-web` | `frontend` | `VITE_POSTHOG_KEY` (type **Config**, PostHog project token `phc_...`) |
| `oriko9-calc-api` | `backend` | `DATABASE_URL` (Supabase transaction pooler URI, secret), `AI_SERVICE_URL=https://oriko9-calc-ai.vercel.app`, `AI_SERVICE_TOKEN` (secret); optional `API_DOCS`, `MAX_ROWS_PER_OWNER`, `MAX_ROWS_TOTAL` |
| `oriko9-calc-ai` | `ai-service` | `AI_SERVICE_TOKEN` (same value as in `oriko9-calc-api`, secret); optional `GROQ_API_KEY` |

The backend URL appears in exactly one place: `frontend/vercel.json` (rewrite destination).

### 5.3 The internal token (`AI_SERVICE_TOKEN`) — set on 2026-12-17
In the cloud the AI service has a public URL. If the same random string is set as `AI_SERVICE_TOKEN`
in **both** `oriko9-calc-api` and `oriko9-calc-ai`, the backend sends it in the `X-Internal-Token` header
and the AI service rejects any `/parse` call without it (401). Unset = no check (local and Compose).
It is set in both projects: the owner reports that a direct `/parse` answers 401 and Ask the bot works through the backend.
To rotate it, change it in `oriko9-calc-api` first, then in `oriko9-calc-ai` (only one of them = the AI calls fail),
and redeploy both. After changing env vars, redeploy both projects.

### 5.4 Other services
- **Supabase**: project in Frankfurt. Free plan pauses after 7 idle days; resume from the dashboard.
- **PostHog**: EU cloud, project 375297. Autocapture and pageviews are on, but text and element attributes are masked, session recording is off and the id
  lives in `localStorage` (no cookie); no calculation values or client id are sent. Events: pageviews + `calculation_created/updated/deleted`,
  `ai_parse_succeeded/failed`, `api_unreachable`. No typed text, no personal data.
- **Groq**: deliberately not used (owner's decision). Code supports it via `GROQ_API_KEY`.

---

## 6. Rules for agents

1. **Never commit secrets** (`.env`, tokens, connection strings, keys). Values belong in Vercel / GitHub Secrets only.
2. **Never push to `main` directly.** Flow: branch → commit → push → PR → "Create a merge commit" → mirror.
   Every fix batch and every run ends with the **Publish step** (section 6b), automatically. Merging to `main` and
   the mirror redeploy all three Vercel projects (the live site), so publish only with green local checks.
3. Keep the local course setup working with no keys (SQLite + offline model). Cloud features must stay env-var switches.
4. Tests never call a real LLM (`TestModel` / `FunctionModel` only).
5. **Work autonomously** (owner's decision, 2026-12-15): don't ask the owner questions and don't wait for a "go".
   Follow these docs and the task's plan; when you must choose, choose, log it (`D-NN` / `FD-NN` entry) and continue.
   What only the owner can do (passwords, codes, payments, cloud dashboards, `PARKED` items) goes under Needs human
   while the work continues. A deviation from the docs is logged as a decision titled `Deviation: ...`.
   After finishing: a short summary.
6. The owner reads Hebrew. When answering him in Hebrew, start every line and bullet with a Hebrew word
   (lines that start with English break right-to-left display).
7. Course ethics: communication with OSS maintainers and Discord posts are written by the owner himself.
8. Bugs and small improvements go through `docs/FIXES.md` (process + queue, one batch = one branch = one PR);
   their log is `docs/FIXES_LOG.md`. Bigger work gets a run section in `docs/AUTORUN_PLAN.md`.

## 6b. Publish step (automatic at the end of every fix batch and every run)

Runs by itself right after the batch report / the run's final report (and tag) are committed. No owner approval
(owner's decision, 2026-12-15). **Condition: every local check in the log is green.** If one is red: push the branch,
open the PR as a draft (`gh pr create --draft`), don't merge, write it under Needs human, stop.
1. **Commit.** On the feature branch (never `main`), commit every pending doc edit. Update section 1 here (Status /
   Open tasks) to the state after the merge ("merged in PR #N, live after the mirror").
2. **Push.** `git push -u origin <branch>`; a run also pushes its tag (`git push origin <tag>`).
3. **PR.** `gh pr create --base main --head <branch> --title "<title>" --body "<3–6 lines from the Report, and the
   path of the log section>"`. If `gh` is missing or not logged in: put the compare URL
   `https://github.com/EASS-PART-A-2026-X/calculator-app/compare/main...<branch>` under Needs human and stop.
4. **Publish record.** Add `### Published` to the batch/run log now: PR number and URL, date, the local check counts,
   and the PR checks' result (e.g. "not started: org billing, section 7"). Commit `docs: publish record`, push.
   The record is then part of the merge; never commit after the merge (that commit would stay off `main`).
5. **Merge.** `gh pr merge <number> --merge`. Only a merge commit: never `--squash`, `--rebase`, `--admin` or
   `--delete-branch`. Org checks that "were not started" (billing, section 7) don't block: the local checks are
   the evidence.
6. **Mirror.** `git fetch origin`, then
   `git push --force https://github.com/oriko9/calculator-app.git origin/main:refs/heads/main`.
   Success: `<old>..<new>` or `(forced update)` in the output, not "Everything up-to-date".
7. **CI evidence.** (Since FIX-09, CI skips pushes that change only `docs/**` or `*.md`: for a docs-only batch there
   is no new run, so the PR comment says "CI skipped: docs only".) The mirror push starts CI in `oriko9/calculator-app` (the owner's own minutes; it runs).
   `gh run list -R oriko9/calculator-app --workflow CI --limit 1`, wait for it (`gh run watch <id> -R
   oriko9/calculator-app`), then `gh pr comment <number> --body "Merged as <sha>. Mirror: <line>. CI on the
   mirror: <result + run URL>."` If that CI fails, add a FIX item for the next batch; don't revert on your own.
8. **Hand over and continue.** Short summary for the owner (the reviewing agent checks the live site). Then go on
   with the next item under "Current state and next work" in `CLAUDE.md`; stop only when nothing is left there.

---

## 7. Gotchas learned the hard way

- **Pasted values can carry a trailing newline.** A Supabase URL pasted into Vercel ended with `\n`, so Postgres
  looked for a database named `postgres\n`. `backend/app/db.py` now strips the URL.
- **`VITE_*` vars must be type "Config" in Vercel**, not "Secret": Vite bakes them into the public bundle,
  and Vercel refuses to store a public-prefixed var as a secret. Redeploy after changing them (read at build time).
- **The mirror needs `persist-credentials: false`** on checkout, or git reuses the course repo's token and the push fails.
- **The calculator's global keyboard handler** must ignore keys typed into inputs (fixed in `main.jsx`;
  Playwright `fill()` hides this class of bug, so the e2e test uses `keyboard.type`).
- Vercel may ask the owner for an email verification code on deploys. Agents must leave codes and passwords to him.
- **Resolved 2026-12-17 by making both repos public.** History: **GitHub Actions in the course org didn't start** (checked by the reviewing agent, 2026-12-15). Since 2026-12-14
  12:13 UTC every job of every CI and mirror run in `EASS-PART-A-2026-X/calculator-app` (CI #55–#66, mirror #5–#8)
  ends after 2–10 s with "The job was not started because recent account payments have failed or your spending limit
  needs to be increased"; the last green org runs are CI #53/#54 (12:07 UTC). Facts: private repos use the org's
  Actions minutes, while public repos in the org keep running; other private repos in the org showed the same
  failure on 2026-12-14 (one of them ran again for a while that evening, so the org's billing state changes); the
  owner is not an org owner (`/organizations/EASS-PART-A-2026-X/settings/billing` → 404), so only the lecturer can
  see the cause and fix it. The code is not the cause: the same `main` runs green in the personal mirror repo
  (CI #4–#6 on `ac686a2`, `2ccc0e1`, `7ebf38b`), which is the CI evidence until then (Publish step 7). One CI run
  costs about 8 billed minutes (7 jobs, each rounded up to a whole minute); FIX-09 cuts the waste.

---

- **Every `/api` call must go through `request()`** in `api.js`: it adds the `X-Client-Id` header (without it the call would read the shared `public` bucket) and logs to X-ray. Only `checkHealth` is outside on purpose.
- **nginx `add_header` inheritance:** a `location` with its own `add_header` (`/sw.js`) drops the server-level ones. The five security headers live in `frontend/nginx-security-headers.conf` and are `include`d in both places; keep `vercel.json` in step.
- **`VERCEL` decides the docs switch:** `/docs`, `/redoc`, `/openapi.json` are off whenever the env var `VERCEL` is set (Vercel sets it) unless `API_DOCS=on`; on everywhere else.
- **`init_db` upgrades an old table in place** (`upgrade_schema` adds `owner_id`, default `public`); there is no Alembic. A new column needs the same kind of step.
- **X-ray hooks are in `api.js` and `analytics.js`.** Any new fetch must go through `request()` so it shows in the Network log. The health poll deliberately does not (`checkHealth`), or it would flood the log and fire `api_unreachable`.
- **e2e selectors depend on accessible names** (list in `docs/AUTORUN_PLAN.md`, Run 3 rules). Rail buttons are named `Calculator`, `Saved`, `Ask the bot`, `X-ray mode`, `Settings`; keep them from clashing with `Ask` / `Save` (exact matches) and digit keys.
- **`npm test` lists its globs** (`src/*.test.js src/xray/*.test.js`): a test in a new folder must be added to the script.
- Google Fonts load from a `<link>` in `index.html`; the service worker never intercepts cross-origin requests, and the CSS has system-font fallbacks for offline use.

## 8. Related places
- Open-source work: `C:\Users\ori\PR PROJECT` (its own `CLAUDE.md`, `research/evidence.md`).
- Course requirements and status: the claude.ai project "EASS" (doc `משימות קורס פיתוח יוסי אליעז`).
