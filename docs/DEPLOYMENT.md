# Deployment guide (free cloud)

Local `docker compose up --build --wait` needs none of this. The cloud setup is an extra layer
switched on only by environment variables. **Never put a real key, token or password in a file.**

## 1. Mirror to your personal repo

Vercel Hobby cannot deploy a private repo owned by an organization, so
`.github/workflows/mirror.yml` force-pushes `main` to a private personal repo on every push.

1. Create an **empty private** repo `Oriko9/calculator-app` (no README).
2. Create a fine-grained personal access token: only that repo, permission **Contents: read and
   write**, expiry **after Feb 2027**.
3. In the course repo: Settings → Secrets and variables → Actions → add secret `MIRROR_TOKEN`.
   Optional variable `MIRROR_REPO` (default `Oriko9/calculator-app`).
4. Push to `main` (or run the workflow manually). Without `MIRROR_TOKEN` the job skips with a notice.

Never edit the personal repo directly: it is overwritten on every push.

## 2. Supabase (database)

1. Create a free project in the **Frankfurt** region.
2. Project → Connect → **Transaction pooler** (port **6543**). Copy the connection string.
3. Percent-encode the password inside it (`@` → `%40`, `/` → `%2F`, `:` → `%3A`, `#` → `%23`).
   Result: `postgresql://postgres.<ref>:<ENCODED_PASSWORD>@<host>:6543/postgres`
4. This goes into the backend project as `DATABASE_URL` (step 3). The tables are created on the
   first request by the app itself; nothing to run by hand.

## 3. Vercel (three projects)

Import `Oriko9/calculator-app` three times (Add New → Project). Hobby plan, Framework Preset as
detected. Set **Function Region = Frankfurt (fra1)** for the two Python projects (also set in each
`vercel.json`).

| Project | Root directory | Environment variables |
| --- | --- | --- |
| `oriko9-calc-ai` | `ai-service` | `AI_SERVICE_TOKEN` (long random string), `GROQ_API_KEY` (step 4), optional `GROQ_MODEL` |
| `oriko9-calc-api` | `backend` | `DATABASE_URL` (step 2), `AI_SERVICE_URL` = `https://oriko9-calc-ai.vercel.app`, `AI_SERVICE_TOKEN` (the same string as above) |
| `oriko9-calc-web` | `frontend` | `VITE_POSTHOG_KEY` (step 5), optional `VITE_POSTHOG_HOST` |

Notes:
- Deploy order: ai, then api, then web.
- If Vercel gives a project a different URL, change `AI_SERVICE_URL` and the rewrite destination in
  `frontend/vercel.json` (the only place the API URL is written).
- If a Python build says it cannot find the app, add a one-line `index.py` with
  `from app.main import app` in that project's root directory (decision D-09 in the run log).

## 4. Groq key

Create a free key at console.groq.com and paste it as `GROQ_API_KEY` in `oriko9-calc-ai`.
Free tier is rate limited: a 429 reaches the UI as "AI assistant unavailable" (backend 503), and
saving calculations keeps working. With no key the offline model answers.

## 5. PostHog key

Create a project (EU cloud), copy the **Project API key** (`phc_...`), set it as `VITE_POSTHOG_KEY`
in `oriko9-calc-web`, and redeploy (Vite reads it at build time). Events sent: `calculation_created`,
`calculation_updated`, `calculation_deleted`, `ai_parse_succeeded`, `ai_parse_failed` (only the error
kind), `api_unreachable`, plus pageviews. No typed text, no personal data.

## 6. Smoke checklist on the live URL

- [ ] Open the web URL: the calculator loads and the Saved calculations panel shows the empty state.
- [ ] `<web>/api/health` returns `{"status":"ok"}`.
- [ ] Create, edit and delete a calculation; reload the page: the data persists (Supabase table
      editor shows the row).
- [ ] "Ask in words": `what is 15% of 80` shows `0.15 × 80`; Save adds a row.
- [ ] PostHog → Activity shows the events within a minute.
- [ ] **AI off:** in `oriko9-calc-api` remove `AI_SERVICE_TOKEN` (or set `AI_SERVICE_URL` to a wrong
      URL) and redeploy. Ask again: "AI assistant unavailable" (backend 503), CRUD still works.
      Restore the variable afterwards.
