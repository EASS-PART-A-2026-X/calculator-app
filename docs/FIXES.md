# FIXES.md — how to handle bugs and small improvements

Read this when the owner says "read docs/FIXES.md", "work on the fixes", or names a `FIX-NN` item.
It has two parts: the **process** (sections 1–4, always the same) and the **queue** (section 5, the items to do).
The log of the work goes to `docs/FIXES_LOG.md`. Read `AGENTS.md` first, as always.

---

## 1. Scope
- Bugs and small improvements that don't need a new run plan (roughly: a few files, one area, under a day).
- Bigger work (new features, security, refactors across services) gets a run section in `docs/AUTORUN_PLAN.md`.
- Work on the items whose status is `OPEN`, in queue order, unless the owner names specific items.
  Never start a `PARKED` item: it waits for the owner's decision.

## 2. Process (one batch = one branch = one PR)
Work without asking the owner: decide, log an `FD` entry, continue (AGENTS.md rule 5). The batch ends
with the automatic Publish step.
1. **Start the batch.** `git fetch origin`, then `git switch -c fix/batch-<N>-<topic> origin/main`
   (N = next batch number in `docs/FIXES_LOG.md`). Uncommitted or new doc files (`AGENTS.md`, `CLAUDE.md`,
   `docs/*.md`, including this file the first time) come along: commit them first as `docs: <what changed>`. If switching conflicts: stash, switch,
   pop, resolve keeping both sides, and log it.
2. **Open the batch in the log.** Append `## Batch N — <topic>` to `docs/FIXES_LOG.md` (template in that file):
   date, branch, the item list with status, then empty Decisions / Action log / Report / Needs human.
   Set each item you take to `IN PROGRESS` in section 5 of this file.
3. **For each item, in order:**
   - **Reproduce first.** Write the failing test from the item's "Acceptance" (unit or e2e), run it, see it fail.
     If you can't reproduce, mark the item `BLOCKED (cannot reproduce: ...)`, log what you tried, go to the next item.
   - **Fix** with the smallest change that meets "Expected". Match the existing style. Short comment on the "why"
     where it is not obvious.
   - **Verify** (section 3 commands for the areas you touched). All green before the commit.
   - **Log** the item in the batch's Action log: files touched, decisions (FD numbers), commands and results (counts).
   - **Commit** one commit per item: `fix(FIX-NN): <summary>` (or `feat(FIX-NN): ...` for an improvement).
   - Set the item's status in section 5 to `DONE (batch N, <short sha>)`.
4. **Decisions are logged while you work.** Every choice between options, every chosen value (size, breakpoint,
   threshold, text), every deviation from the item's "Expected", and every changed or deleted test assertion gets an
   entry in the batch's Decisions, *before* that item's commit. Numbering is global for fixes: `FD-01`, `FD-02`, ...
   (separate from the run plans' `D-NN`). Format:
   ```
   ### FD-NN · FIX-NN · <short title>
   - Context: what forced the choice.
   - Options: the 2–3 options considered.
   - Choice: what was done (file and function/selector).
   - Why: one or two sentences.
   - To change later: how (which value, which line, which test).
   ```
5. **Finish the batch.** Run the full checks for every area touched (section 3). Update docs if behaviour or
   layout changed (README section, screenshots in `docs/screenshots/`, a new `AGENTS.md` gotcha if you learned one).
   Write the batch Report (one row per item: result, tests added, before → after numbers) and Needs human.
   Commit `docs: fixes batch N report`, then go straight on to step 6.
6. **Publish (automatic).** Run the **Publish step** in `AGENTS.md` section 6b right away, without asking: commit
   pending doc edits, push, PR, `### Published` record, merge commit, mirror, CI evidence on the mirror, PR comment.
   If a local check is red, it opens a draft PR instead and stops (written under Needs human).

## 3. Checks per area
| Area touched | Commands (from the service folder) |
| --- | --- |
| frontend | `npm test`, `npm run build`, `npm run e2e` (desktop + mobile) |
| backend | `uv run pytest -q`, `uv run ruff check .`, `uv run ruff format --check .` |
| ai-service | same as backend, plus `uv run python ../evals/run_evals.py` |
| Dockerfiles, `nginx.conf`, `compose.yaml` | `docker compose up --build --wait` + the smoke steps in `.github/workflows/ci.yml`, then `docker compose down -v` |

## 4. Rules (short; the full list is in AGENTS.md and the Run 3 rules in docs/AUTORUN_PLAN.md)
- Course constraints stay true: Compose from a clean clone with no keys; all CRUD from the browser on :8501;
  Loading/Empty/Error states with Retry; AI down → friendly message, CRUD keeps working.
- Keep the accessible names the e2e tests use (list in the Run 3 rules). If one must change, update the test in the
  same commit and log an FD entry.
- No new runtime dependencies unless the item says so. No secrets anywhere. No cloud settings.
- The owner defends every line on 2027-01-11: small, readable changes.
- When writing for the owner in Hebrew: every line starts with a Hebrew word (AGENTS.md rule 6).

### הוראות לבעלים
- **להוספת תקלה או שיפור:** מעתיקים את התבנית שבסוף הקובץ לתור (סעיף 5) וממלאים אותה, או מבקשים מהסוכן הבודק להוסיף.
- **להפעלה:** פותחים סשן חדש ב-Claude Code וכותבים: `Read docs/FIXES.md and work on the open items.`
- **לפריט אחד בלבד:** `Read docs/FIXES.md and do FIX-03 only.`
- **פרסום:** אוטומטי. בסוף כל סבב Claude Code דוחף, פותח בקשת מיזוג, ממזג, מריץ מראה ובודק את ה-CI בריפו האישי, בלי לשאול.
- **בסוף הסשן:** מסתכלים ב-`docs/FIXES_LOG.md` ובבקשת המיזוג. תחת "Needs human" יופיע רק מה שבאמת דורש אותך.

---

## 5. Queue

Status values: `OPEN` → `IN PROGRESS` → `DONE (batch N, sha)` · `BLOCKED (reason)` · `PARKED (waits for owner)`.

### FIX-01 · The calculator card grows with a long expression · DONE (batch 1, b638ba0)
- **Seen:** live site, 2026-12-14, by the reviewing agent (measured in the browser).
  At 1366×768 the card is 300px wide when empty, 470px at 15 characters, 998px at 35, 2054px at 75 (the page then
  scrolls sideways: `scrollWidth` 2418). At 390×844 (phone) the card becomes 1658–2186px wide. The font stays 44px.
  The Ask the bot panel gets squeezed or pushed off screen.
- **Cause:** `frontend/src/styles.css`: `.calculator-card { flex: 0 0 300px }` (and `flex: 1 1 100%` in the mobile
  media query) while a flex item's `min-width` is `auto`, and `.display output` is `white-space: nowrap`. The long
  text sets the card's minimum width.
- **Expected:** the card's width never depends on its content (300px beside the chat panel, full width on phones).
  The display font steps down as the text gets longer (full size for short input, then smaller, then a smallest
  size), and past the smallest size the newest characters stay visible (scroll the output to its end on every
  change). Same for long results (e.g. `3.1633747901E12`).
- **Acceptance:** e2e at 1280×720 and 390×844: typing 60 digits leaves the card width unchanged (±1px), no horizontal
  page scroll (`scrollWidth <= innerWidth`), and the last typed digits are visible. A unit test for the font-step
  helper if one is extracted.
- **Files (likely):** `frontend/src/styles.css`, `frontend/src/Calculator.jsx`, maybe a small helper module.

### FIX-02 · History rows stick out of the sidebar · DONE (batch 1, dade2fb)
- **Seen:** live site, 2026-12-14. The sidebar's content box ends at x=316, the history rows end at x=333 (rows are
  245px wide in a 228px box). The values touch the sidebar edge; in X-ray mode the last digit is clipped
  (`= 1404.5384067…`). The Saved form below is correctly 228px, so the right edges don't line up.
- **Cause:** `.history-list` is a grid whose items keep `min-width: auto`; each `li` is a flex row with long
  unbreakable tokens (`3.16337479×444`).
- **Expected:** rows stay inside the sidebar's content box. A long expression wraps or ends with an ellipsis;
  the result is always fully readable (it may wrap to a second line, like `89555666×35323` does today).
- **Acceptance:** e2e: after saving a 30+ character calculation to the history, every history row's right edge is
  ≤ the sidebar's content right edge, and the result element is not clipped (`scrollWidth <= clientWidth`).
- **Files (likely):** `frontend/src/styles.css`, maybe `frontend/src/layout/Sidebar.jsx`.

### FIX-03 · "Ready to calculate" is shown twice while typing · DONE (batch 1, 137072b)
- **Seen:** live site, 2026-12-14. While typing `12+3` the display reads `Ready to calculate` above the expression,
  and the status line above the display also says `READY Ready to calculate.` (R3.6 removed it only for an empty
  display and asked whether it should go while typing too: yes.)
- **Expected:** the small line in the display shows a live preview of the result (`= 15` for `12+3`) when the
  expression is complete and valid, and nothing otherwise (empty, trailing operator, open bracket, division by zero).
  Use the existing evaluator in `frontend/src/calculator.js` (no new parser). The preview never adds to the history,
  never sends analytics and never calls the network.
- **Acceptance:** unit test for the preview function (`12+3` → `= 15`; `12+` → empty; `5/0` → empty; empty → empty);
  e2e: after typing `12+3` the display contains `= 15` and does not contain `Ready to calculate`.
- **Files (likely):** `frontend/src/Calculator.jsx`, `frontend/src/calculator.js` (+ its test).

### FIX-04 · The Ask the bot panel is shorter than the calculator · DONE (batch 1, 1328bdc)
- **Seen:** live site, 2026-12-14, widths 1024–1366: calculator card 645px tall, chat panel 368–388px, leaving an
  empty area under the chat panel.
- **Cause:** `.main-row { align-items: flex-start }`.
- **Expected:** when the two panels sit side by side, they have the same height and the chat list grows to fill it
  (it still scrolls when the conversation is long). When the row wraps (narrow window, X-ray on), the chat panel keeps
  its natural height.
- **Acceptance:** e2e at 1280×720: the two panels' heights differ by ≤ 2px; at 390×844 nothing changes.
- **Files (likely):** `frontend/src/styles.css`.

### FIX-05 · Status card below the fold on short screens · DONE (batch 4, 800589c)
- **Seen:** 2026-12-14. At heights of 720–768px the sidebar (history + saved form + saved list + status) is 840px
  tall, so the Status card needs a scroll. At 1920×889 everything fits.
- **Options for the owner:** leave it; or make the history list scroll inside a fixed height; or collapse the Saved
  form. Don't start until the owner picks one.
- **Owner's choice (2026-12-17):** keep the Status card always visible. Measured on `main`: with 5 history rows the
  sidebar is 1078px tall, so the card was below the fold at every height up to 1080. Done as a sticky card (FD-11);
  the history is already capped at 5 rows, so a scrolling history list would not have helped.

### FIX-06 · Flaky e2e: "rail and sidebar reach the bottom" · BLOCKED (cannot reproduce: 120 runs, batch 2)
- **Seen:** batch 1 (2026-12-14). `frontend/e2e/responsive.spec.js` "rail and sidebar reach the bottom..." failed once
  in a full run ("Status card not fully in viewport") and passed on every rerun, also on the base code.
- **Cause:** unknown; likely the test reads layout before fonts or the history list settle.
- **Expected:** the test waits for a stable layout (e.g. `document.fonts.ready`, `expect.poll` on the measurement) and
  never fails on correct code.
- **Acceptance:** `npx playwright test responsive --repeat-each=10` passes 10/10 on desktop and mobile.
- **Files (likely):** `frontend/e2e/responsive.spec.js`.

### FIX-07 · History tooltip shows `*` and `/` · DONE (batch 2, 8cca9bd)
- **Seen:** batch 1 review (2026-12-14). The history row shows `3.16337479×444`, but its new `title` tooltip shows the
  raw `3.16337479*444` (`frontend/src/layout/Sidebar.jsx`).
- **Expected:** the tooltip shows the same symbols as the row (`×`, `÷`).
- **Acceptance:** e2e or unit check that the row's `title` equals its visible text when not truncated.
- **Files (likely):** `frontend/src/layout/Sidebar.jsx`.

### FIX-08 · The calculator card height jumps a few pixels while typing · DONE (batch 2, 7823952)
- **Seen:** live site, 2026-12-15, by the reviewing agent. At 1366 and 1280 wide the card is 645px tall when empty,
  650px while the preview line shows (`= 15`), and 637px once the font steps down to `small` (60 digits). The chat
  panel follows, so both panels move a little while typing. At 390 wide it stays 625px.
- **Cause:** the display's height follows the output's font size and whether the preview line has text.
- **Expected:** the display keeps one height whatever is typed (e.g. a fixed line height or min-height for the output
  line and the preview line).
- **Acceptance:** e2e at 1280×720: the card height is equal (±1px) for an empty display, `12+3` and 60 digits.
- **Files (likely):** `frontend/src/styles.css`.

### FIX-09 · CI spends more Actions minutes than needed · DONE (batch 3, 96068e7)
- **Seen:** 2026-12-15, reviewing agent (CI investigation, AGENTS.md section 7). `.github/workflows/ci.yml` runs on
  every `push` to any branch and on every `pull_request`, so each push to a PR branch runs CI twice; tag pushes run
  the full CI too (run #54 for `redesign-ready`); docs-only commits run all 7 jobs; `mirror.yml` also starts a runner
  in the personal repo, where it has no token and only prints a notice. One CI run ≈ 8 billed minutes (run #53:
  7 jobs, 3m 12s in total, each job rounded up to a whole minute).
- **Expected:** CI runs on `pull_request` and on `push` to `main` only (no tag pushes, no other branches); it is
  skipped when only docs change (`paths-ignore`: `docs/**` and `**/*.md`); the `mirror` job runs only in the course repo
  (`if: github.repository == 'EASS-PART-A-2026-X/calculator-app'` on the job, so no runner starts in the mirror).
  The personal repo keeps running CI on its `main` pushes (that is the CI evidence). Jobs, steps and the course
  checks stay exactly as they are.
- **Acceptance:** both workflow files parse as YAML (e.g. `uvx --with pyyaml python -c "import yaml; [yaml.safe_load(open(f)) for f in ('.github/workflows/ci.yml', '.github/workflows/mirror.yml')]"`);
  after the merge, the CI run in `oriko9/calculator-app` is green (Publish step 7) and no `mirror` run appears there.
- **Files (likely):** `.github/workflows/ci.yml`, `.github/workflows/mirror.yml`.

### FIX-10 · Enforce the Content-Security-Policy · DONE (batch 4, 01b3d84)
- **Seen:** Run 4 left the CSP as `Content-Security-Policy-Report-Only` until a live check with PostHog loaded
  (`docs/SECURITY.md` section 5).
- **Live check (2026-12-17, reviewing agent, built-in browser on the live site):** saved a calculation, asked the bot,
  turned X-ray on. Console: no CSP report-only messages. Every resource came from `'self'`, `fonts.googleapis.com`,
  `eu-assets.i.posthog.com` or `eu.i.posthog.com` (all allowed); PostHog `config`, scripts and `/i/v0/e/` events
  answered 200; fonts Inter and JetBrains Mono loaded.
- **Expected:** the same policy, enforced: header `Content-Security-Policy` in `frontend/vercel.json` and
  `frontend/nginx-security-headers.conf`. No change to the policy itself.
- **Acceptance:** `vercel.json` parses; a one-off Playwright run with the enforced header on every response
  (save, Ask, X-ray) reports zero `securitypolicyviolation` events; after the merge the live site sends
  `Content-Security-Policy` and the console stays clean with PostHog loaded.
- **Files:** `frontend/vercel.json`, `frontend/nginx-security-headers.conf`.

### FIX-11 · The sticky Status card covers the edit form's buttons · DONE (batch 5, 7fb797e)
- **Seen:** 2026-12-24, while recording the demo video at 1536×864: with a saved row in edit mode, the Status card
  (sticky since FIX-05) sat over the "Save changes" button, so a click hit the card. Same at 1366×768.
- **Expected:** an open edit form is never covered; FIX-05 keeps working otherwise.
- **Acceptance:** e2e at 1366×768: after Edit, the element under the centre of "Save changes" is the button itself;
  the FIX-05 tests still pass.
- **Files:** `frontend/src/styles.css`, `frontend/e2e/layout.spec.js`.

---

## 6. Template for a new item (copy into section 5)
```
### FIX-NN · <one-line problem> · OPEN
- **Seen:** where, when, by whom; exact numbers or text if possible.
- **Cause:** if known (file, selector, function). Otherwise "unknown".
- **Expected:** what it should do instead.
- **Acceptance:** the test(s) that prove it (unit / e2e / manual check).
- **Files (likely):** ...
```
