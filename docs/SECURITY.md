# Security

What was checked, what was changed in Run 4 (security hardening), and what is left on purpose.
Decisions behind each control: `docs/AUTORUN_LOG.md`, section "Run 4" (D-28 to D-34).

## 1. What we protect, and from whom

| Asset | Threat we care about |
| --- | --- |
| Saved calculations (the Supabase table) | A curious classmate or a random script reading, editing or deleting other people's rows |
| The free quotas (Supabase 500 MB, Vercel Hobby) | A script that creates rows or calls the AI service in a loop |
| The AI service | Being called directly from the internet, bypassing the backend |
| What the services reveal about themselves | Public API docs, error messages with internal details |
| Visitors' typed text | Leaking it to the analytics tool |

Not in scope: targeted attacks, accounts and passwords (there are none), a payment or personal-data flow (there is none).

## 2. Findings and status

| # | Finding | Status |
| --- | --- | --- |
| F1 | No ownership: anyone could list, edit and delete every saved calculation | **Fixed** in phases 28 (`99d2abf`) and 29 (`8b2b8d5`): per-browser `X-Client-Id`; another owner's row is a 404 |
| F2 | No cap on rows | **Fixed** in phase 28: 100 rows per owner (409), 10,000 in total (503) |
| F3 | The cloud AI service answers `/parse` without the internal token | **Fixed** on 2026-12-17: the owner set `AI_SERVICE_TOKEN` in both Vercel projects (the code already supported it). Direct `/parse` answers 401; Ask the bot works through the backend (reported by the owner, re-checked live by the reviewing agent the same day) |
| F4 | `/docs`, `/redoc`, `/openapi.json` public on both cloud services | **Fixed** in phases 26 (`82311c1`) and 27 (`3507867`): off on Vercel, on locally |
| F5 | No security headers on the web app | **Fixed** in phase 30 (`8d061d2`); the CSP is enforced since FIX-10 (`01b3d84`, 2026-12-17) after a clean live check with PostHog loaded |
| F6 | The backend's 503 echoed the upstream error | **Fixed** in phase 26: fixed text, the reason goes to the server log |
| F7 | PostHog autocapture sent the text of clicked elements; the docs said "no typed text" | **Fixed** in phase 29 (masking on) and the wording corrected in `AGENTS.md` 5.4 |
| F8 | AI output: unbounded `explanation`, `a`/`b` may be NaN or infinite | **Fixed** in phase 27: 300 characters, finite numbers; a violation is a 422, never a 500 |
| F9 | The list returns at most 100 rows and the UI has no paging | **Fixed by design** in phase 28: the cap per browser is 100, so the list always shows everything |

Checked and fine (no action): no secrets in git history; `npm audit --omit=dev` and `pip-audit` report 0 known
vulnerabilities; CI uses `pull_request` with read-only permissions; no `dangerouslySetInnerHTML`, `innerHTML` or
`eval`; no CORS headers, so other websites cannot call the API from a browser; Supabase security advisor shows 0
issues; PostHog session recording was never loaded; `MIRROR_TOKEN` expires after Feb 2027.

## 3. How each control works

- **Ownership** (`backend/app/main.py`: `get_owner`, `get_or_404`; `backend/app/models.py`: `Calculation.owner_id`).
  The browser creates a random UUID v4 once (`frontend/src/clientId.js`, `localStorage` key `calculato.clientId`) and
  `request()` in `frontend/src/api.js` sends it as header `X-Client-Id` on every `/api` call. `get_owner` accepts only
  the plain lower- or upper-case v4 form (else 400). No header means the shared owner `public`, so curl, Swagger and the
  CI smoke steps work as before. Every `/calculations` route filters by the owner; a foreign row is answered 404 like a
  missing one. `owner_id` is a column only: it is in no request or response body.
- **Row caps** (`check_row_caps` in `backend/app/main.py`): on create, count the owner's rows (`MAX_ROWS_PER_OWNER`,
  default 100 → 409), then all rows (`MAX_ROWS_TOTAL`, default 10000 → 503).
- **Upgrade of an old database** (`upgrade_schema` in `backend/app/db.py`): if `owner_id` is missing it adds the column
  (default `public`) and an index, once. Old rows land in the `public` bucket.
- **API docs switch** (`docs_enabled` in both `app/main.py` files): `API_DOCS=on|off`; unset means off when the
  environment variable `VERCEL` is set, on otherwise.
- **Quiet 503** (`ai_parse` in `backend/app/main.py`): the text is fixed; the reason is logged.
- **AI output limits** (`ai-service/app/schemas.py`): `explanation` ≤ 300 characters, `a` and `b` finite.
- **Internal token** (`ai-service/app/main.py`, `backend/app/ai_client.py`): when `AI_SERVICE_TOKEN` is set in both
  projects, `/parse` answers 401 without the `X-Internal-Token` header.
- **Security headers** (`frontend/vercel.json` for the cloud, `frontend/nginx.conf` plus
  `frontend/nginx-security-headers.conf` for Docker): `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`,
  `Permissions-Policy`, and `Content-Security-Policy` (enforced; a new outside host must be added in both files).
- **PostHog privacy** (`frontend/src/analytics.js`): `mask_all_text`, `mask_all_element_attributes`, no session
  recording, `persistence: "localStorage"` (no cookie). The client id is never sent to PostHog.

## 4. How to verify

Local:

```powershell
cd backend;    uv run pytest -q          # includes tests/test_ownership.py
cd ai-service; uv run pytest -q
cd frontend;   npm test; npm run build; npm run e2e   # includes e2e/privacy.spec.js
docker compose up --build --wait
curl -sI http://127.0.0.1:8501/          # the five headers
```

Two browsers, two ids (isolation): `curl -H "X-Client-Id: <uuid-1>" -X POST ...` then `GET /api/calculations` with
`<uuid-2>` returns `[]`.

Live (after the merge and the mirror):

1. `https://oriko9-calc-api.vercel.app/docs` and `https://oriko9-calc-ai.vercel.app/docs` answer 404.
2. `curl -I https://oriko9-calc-web.vercel.app/` shows the headers; the browser console shows no
   Content-Security-Policy errors with PostHog loaded (checked 2026-12-17 in report-only mode, then enforced in FIX-10).
3. Two different browsers (or one normal window and one private window) do not see each other's saved rows.
4. `POST /parse` on the AI host without the token answers 401; the web app's Ask still works (checked by the owner on 2026-12-17, after `AI_SERVICE_TOKEN` was set).

## 5. Known limitations (accepted)

- **No accounts.** The client id is a secret kept in the browser. Whoever has it can use those rows; clearing site
  data (or another browser or device) loses access to them. The `public` bucket is shared by design.
- **No per-IP rate limiting.** Serverless instances share no memory, so a counter would need Vercel Firewall or Redis.
  The row caps limit the damage, not the request rate.
- **The caps are not atomic.** Two creates at the very same moment can pass the check together (one or two rows over).
- **No consent banner** for PostHog. It stores its anonymous id in `localStorage`, masks text, and sends no personal data.

## 6. Owner actions in the cloud

1. `AI_SERVICE_TOKEN`: **done on 2026-12-17** (one random string in both `oriko9-calc-api` and `oriko9-calc-ai`).
   To rotate it: change it first in `oriko9-calc-api`, then in `oriko9-calc-ai`, and redeploy both (with only one
   project changed the AI calls fail). See `AGENTS.md` 5.3.
2. Optional: `API_DOCS=on` in a project to bring its `/docs` back (for example for a demo).

## הסבר בעברית

- מטרת העבודה: למנוע ממשתמש אחד לראות או למחוק חישובים של משתמש אחר, ולמנוע ממישהו למלא את מסד הנתונים החינמי.
- כל דפדפן יוצר פעם אחת מזהה אקראי (UUID) ושומר אותו ב-localStorage; הוא נשלח בכותרת X-Client-Id בכל קריאה ל-API.
- השרת שומר ליד כל חישוב את המזהה של הבעלים, ומחזיר רק שורות של המזהה שנשלח.
- ניסיון לגשת לשורה של מישהו אחר מחזיר 404, בדיוק כמו שורה שלא קיימת, כדי לא לחשוף שהיא קיימת.
- מי שלא שולח כותרת (curl, Swagger, בדיקות ה-CI) משתמש בדלי משותף בשם public, כך שהקורס יכול לבדוק את ה-API כרגיל.
- זה לא מנגנון התחברות: המזהה הוא סוד שנמצא בדפדפן, ומי שמכיר אותו יכול לעבוד על השורות האלה.
- יש מכסה של 100 שורות לכל דפדפן (409) ו-10,000 שורות בסך הכול (503), כדי שסקריפט לא ימלא את מסד הנתונים החינמי.
- מסד נתונים ישן משודרג אוטומטית בעלייה של השרת: מתווספת עמודת owner_id והשורות הישנות הופכות ל-public.
- בענן כבויים העמודים /docs ו-/openapi.json, כי הם נתנו כפתור מוכן למחיקת נתונים; מקומית הם נשארים פתוחים.
- הודעת השגיאה 503 של ה-AI קבועה ולא חושפת פרטים פנימיים; הסיבה האמיתית נרשמת רק ביומן השרת.
- שירות ה-AI מגביל את הפלט שלו: הסבר עד 300 תווים ומספרים סופיים בלבד, וכל חריגה מסתיימת ב-422 ולא בשגיאת שרת.
- לאתר נוספו כותרות אבטחה: nosniff, מניעת הטמעה בתוך מסגרת (X-Frame-Options), ומדיניות הרשאות שחוסמת מצלמה ומיקרופון.
- מדיניות התוכן (CSP) נאכפת מ-17.12.2026: הדפדפן טוען סקריפטים, גופנים וחיבורים רק מהאתר עצמו, מ-Google Fonts ומ-PostHog. לפני האכיפה היא רצה במצב דיווח, ובבדיקה באתר החי לא הופיעה אף הפרה.
- בכלי PostHog הופעלה הסתרת טקסט, בלי הקלטת מסך ובלי עוגייה, כדי שטקסט שהמשתמש לוחץ עליו לא יישלח החוצה.
- מה שלא נעשה בכוונה: אין חשבונות משתמשים, ואין הגבלת קצב לפי כתובת IP, כי בשרתים ללא מצב אין זיכרון משותף.
- טוקן פנימי: ב-17.12.2026 הוגדר AI_SERVICE_TOKEN בשני פרויקטי Vercel, ולכן קריאה ישירה ל-/parse בלי הטוקן מחזירה 401, ואילו הבוט עובד דרך ה-backend.
