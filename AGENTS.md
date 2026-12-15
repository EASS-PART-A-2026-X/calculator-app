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
| OSS requirement (3 merged PRs, >10k stars) | **Done** (symfony #68289, filament #21101, memos #6635). Evidence table in README; posted in Discord |

### Open tasks
0. **Docs PR #45** (`docs/publish-step-and-fix-queue`: publish step, FIX-06/07/08 queue, batch 1 Published log and
   live review): open. Next: the owner says `push and merge docs/publish-step-and-fix-queue` (section 6b).
0a. **Fixes batch 2** (FIX-06 flaky e2e, FIX-07 tooltip symbols, FIX-08 card height jumps): open in `docs/FIXES.md`.
   Do it before Run 4, so the flaky test doesn't disturb Run 4's e2e runs. FIX-05 is parked (owner decides).
0b. **Security hardening (Run 4): planned**, phases 25–31 in `docs/AUTORUN_PLAN.md` (section "RUN 4", with the
   review findings F1–F9). Starts after PR #45 and fixes batch 2 are merged.
1. Optional: set `AI_SERVICE_TOKEN` in Vercel (see 5.3), so only the backend can call the AI service.
2. Before the demo: open the Supabase dashboard so the free project is not paused (it pauses after 7 idle days).
3. Oral-defense prep: walkthrough of every file, plus a dry run of the grader's clean-clone check.
4. Submit EX3 in Discord `#submit-ex3`.

---

## 2. Architecture

Three independent services. Calls go one way only: **frontend → backend → ai-service**.

| Service | Tech | Local port | Responsibility |
| --- | --- | --- | --- |
| frontend | React 18 + Vite, served by nginx (non-root) | 8501 | UI, Loading/Empty/Error states. Calls only `/api/...` (same origin). Never touches the DB |
| backend | FastAPI + SQLModel | 8000 | The only owner of the data. CRUD on `/calculations`, `/health`, `/ai/parse`. 422 bad input, 404 missing, **503 when the AI fails** |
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
| `oriko9-calc-api` | `backend` | `DATABASE_URL` (Supabase transaction pooler URI, secret), `AI_SERVICE_URL=https://oriko9-calc-ai.vercel.app` |
| `oriko9-calc-ai` | `ai-service` | none yet (optional `AI_SERVICE_TOKEN`, `GROQ_API_KEY`) |

The backend URL appears in exactly one place: `frontend/vercel.json` (rewrite destination).

### 5.3 The internal token (`AI_SERVICE_TOKEN`) — not set yet
In the cloud the AI service has a public URL. If the same random string is set as `AI_SERVICE_TOKEN`
in **both** `oriko9-calc-api` and `oriko9-calc-ai`, the backend sends it in the `X-Internal-Token` header
and the AI service rejects any `/parse` call without it (401). Unset = no check (local and Compose).
After changing env vars, redeploy both projects.

### 5.4 Other services
- **Supabase**: project in Frankfurt. Free plan pauses after 7 idle days; resume from the dashboard.
- **PostHog**: EU cloud, project 375297. Events: pageviews + `calculation_created/updated/deleted`,
  `ai_parse_succeeded/failed`, `api_unreachable`. No typed text, no personal data.
- **Groq**: deliberately not used (owner's decision). Code supports it via `GROQ_API_KEY`.

---

## 6. Rules for agents

1. **Never commit secrets** (`.env`, tokens, connection strings, keys). Values belong in Vercel / GitHub Secrets only.
2. **Never push to `main` directly, and never push or merge on your own.** Flow: branch → commit → push → PR →
   "Create a merge commit" (CI green when it can run; see the org-minutes gotcha in section 7). Pushing, merging and
   the manual mirror happen only in the **Publish step** (section 6b), when the owner asks for it.
   Merging to `main` triggers the mirror, which redeploys all three Vercel projects (the live site).
3. Keep the local course setup working with no keys (SQLite + offline model). Cloud features must stay env-var switches.
4. Tests never call a real LLM (`TestModel` / `FunctionModel` only).
5. Before any large change: give a short plan, the files touched and a token-cost estimate (Low/Medium/High),
   then wait for the owner's "go". After finishing: a short summary.
6. The owner reads Hebrew. When answering him in Hebrew, start every line and bullet with a Hebrew word
   (lines that start with English break right-to-left display).
7. Course ethics: communication with OSS maintainers and Discord posts are written by the owner himself.
8. Bugs and small improvements go through `docs/FIXES.md` (process + queue, one batch = one branch = one PR);
   their log is `docs/FIXES_LOG.md`. Bigger work gets a run section in `docs/AUTORUN_PLAN.md`.

## 6b. Publish step (only when the owner asks)

Trigger: the owner writes `publish batch N`, `publish run N` or `push and merge <branch>`. Never on your own and never
inside an autonomous run. Added 2026-12-14 (owner's decision, after Claude Code correctly refused to push under rule 2).
1. **Check.** You are on the feature branch, not `main`. The batch/run log shows the local checks green. If doc files
   have uncommitted edits, commit them first as `docs: <what changed>`. Nothing else may be uncommitted.
2. **Push.** `git push -u origin <branch>`.
3. **PR.** If `gh auth status` works: `gh pr create --base main --head <branch> --title "<batch/run title>"` with a
   body of 3–6 lines from the log's Report and the path of the log section. If `gh` is missing or not logged in: print
   `https://github.com/EASS-PART-A-2026-X/calculator-app/compare/main...<branch>`, write "PR + merge in the browser"
   under Needs human, and stop; the owner (or the reviewing agent) merges, then says `continue publish`.
4. **Merge.** `gh pr merge <number> --merge` (the settings ask the owner first). Only a merge commit: never `--squash`,
   `--rebase`, `--admin` or `--delete-branch`. If the PR checks fail after ~2s with a billing message (section 7), the
   green local checks in the log are the evidence; say so in one line in the log.
5. **Mirror.** `git fetch origin`, then
   `git push --force https://github.com/oriko9/calculator-app.git origin/main:refs/heads/main` (the settings ask the
   owner first). Harmless if the mirror workflow already ran. Success: the output shows `<old>..<new>` (or
   `+ <old>...<new> (forced update)`), not "Everything up-to-date".
6. **Log.** Add `### Published` to the batch/run log: PR number and URL, merge commit sha, the mirror output line, time.
   Update section 1 (Status / Open tasks) here.
7. **Hand over.** Ask the owner to have the reviewing agent check the live site. Stop.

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
- **GitHub Actions minutes belong to the course org.** On 2026-12-14 the PR checks of #43 failed after 2s with
  "recent account payments have failed or your spending limit needs to be increased": the jobs never started, the code
  was fine (the push run of the same commit was green). When that happens: merge on the green push run plus the local
  regression, and run the mirror by hand (the mirror workflow needs the same minutes):
  `git fetch origin` then `git push --force https://github.com/oriko9/calculator-app.git origin/main:refs/heads/main`.

---

- **X-ray hooks are in `api.js` and `analytics.js`.** Any new fetch must go through `request()` so it shows in the Network log. The health poll deliberately does not (`checkHealth`), or it would flood the log and fire `api_unreachable`.
- **e2e selectors depend on accessible names** (list in `docs/AUTORUN_PLAN.md`, Run 3 rules). Rail buttons are named `Calculator`, `Saved`, `Ask the bot`, `X-ray mode`, `Settings`; keep them from clashing with `Ask` / `Save` (exact matches) and digit keys.
- **`npm test` lists its globs** (`src/*.test.js src/xray/*.test.js`): a test in a new folder must be added to the script.
- Google Fonts load from a `<link>` in `index.html`; the service worker never intercepts cross-origin requests, and the CSS has system-font fallbacks for offline use.

## 8. Related places
- Open-source work: `C:\Users\ori\PR PROJECT` (its own `CLAUDE.md`, `research/evidence.md`).
- Course requirements and status: the claude.ai project "EASS" (doc `משימות קורס פיתוח יוסי אליעז`).
