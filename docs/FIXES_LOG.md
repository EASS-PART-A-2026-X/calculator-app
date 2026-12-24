# FIXES_LOG.md — log of bug-fix and improvement batches

Process and queue: `docs/FIXES.md`. One section per batch, newest at the bottom. Decisions use `FD-NN`, numbered
across all batches (the next free number is one above the highest in this file; the first is `FD-01`).

---

## Batch template (copy for each new batch)

```
## Batch N — <topic>
- Date: YYYY-MM-DD · Branch: fix/batch-N-<topic> · Base: origin/main <short sha>

### Status
| Item | Status | Commit |
| --- | --- | --- |
| FIX-NN | IN PROGRESS / DONE / BLOCKED | <sha> |

### Decisions
### FD-NN · FIX-NN · <short title>
- Context:
- Options:
- Choice:
- Why:
- To change later:

### Action log
#### FIX-NN
- Reproduced: <test name> failed with <message>.
- Files:
- Decisions: FD-..
- Checks: <command> → <result with counts>

### Report
| Item | Result | Tests added | Before → after |
| --- | --- | --- | --- |

### Needs human
- Only what truly needs the owner (passwords, codes, payments, cloud settings, PARKED decisions). Publishing is
  automatic (AGENTS.md 6b).

### Published
- PR #N <url> · date · local checks <counts> · PR checks: <result>
- (after the merge, in a PR comment, not here: merge sha, mirror line, CI on the mirror)
```

---

## Batch 1 — layout
- Date: 2026-12-14 · Branch: fix/batch-1-layout · Base: origin/main ac686a2

### Status
| Item | Status | Commit |
| --- | --- | --- |
| FIX-01 | DONE | b638ba0 |
| FIX-02 | DONE | dade2fb |
| FIX-03 | DONE | 137072b |
| FIX-04 | DONE | 1328bdc |

### Decisions
### FD-01 · FIX-01 · Font steps and thresholds
- Context: the display font must shrink as text grows, in a fixed-width card (300px, about 228px of text room).
- Options: (a) measure the text in JS and scale to fit; (b) three fixed steps chosen by text length; (c) CSS only.
- Choice: (b). `displayFontStep(text)` in `frontend/src/calculator.js`: up to 8 characters `large` (unchanged 44px size),
  up to 13 `medium` (1.75rem), more `small` (1.25rem). The step is set as `data-size` on the display `<output>` and
  styled in `styles.css` (`.display output[data-size=...]`).
- Why: simple to read and to unit test; no measuring code. The thresholds come from the mono font's width of about
  0.6em per character.
- To change later: the two numbers in `displayFontStep` and the two font sizes in `styles.css`.

### FD-02 · FIX-01 · Keep the newest characters in view
- Context: past the smallest font a long expression still overflows the display.
- Options: right-align with `direction: rtl` (breaks operators order); scroll the output to its end.
- Choice: `useLayoutEffect` in `Calculator.jsx` sets `scrollLeft = scrollWidth` on the output whenever the text changes.
- Why: keeps the text direction normal; the output already has `overflow: auto` with the scrollbar hidden.
- To change later: the effect in `Calculator.jsx`.

### FD-03 · FIX-02 · Ellipsis for the expression, wrap for the result
- Context: history rows (flex rows in a grid) were wider than the sidebar because of unbreakable tokens.
- Options: (a) wrap both parts; (b) ellipsis on the expression, wrap the result; (c) horizontal scroll per row.
- Choice: (b). `.history-list` gets `grid-template-columns: minmax(0, 1fr)`; the expression `<span>` is `flex: 1 1 0`
  with `text-overflow: ellipsis` and a `title` with the full text (`Sidebar.jsx`); the result `<strong>` may wrap
  (`overflow-wrap: anywhere`, right aligned).
- Why: the result is the part the user needs; the expression is still readable in full via the tooltip.
- To change later: the two `.history-list` rules in `styles.css`.

### FD-04 · FIX-03 · What the preview shows
- Context: the display's small line should show a live result instead of "Ready to calculate".
- Options: (a) always show `= result`, even for a plain number; (b) hide it when the result equals what is typed.
- Choice: (b). `previewResult(expression, options)` in `frontend/src/calculator.js` uses `evaluateExpression` and
  `formatResult` (same preferences as "="); any error gives an empty string. A plain number (`15`, or the result
  after "=") gives no preview, so it does not repeat the big number below it.
- Why: matches "nothing otherwise" and avoids `42` / `= 42` right after pressing equals.
- To change later: the `result === expression.trim()` line in `previewResult`.

### FD-05 · FIX-03 · Removed the unused `readyMessage` text
- Context: the display no longer uses `readyMessage`, so the key was dead in both languages.
- Choice: deleted it from `frontend/src/i18n.js` (en and de). The status line keeps `Ready to calculate.` (separate key).
- To change later: re-add the key and use it in `Calculator.jsx`.

### FD-06 · FIX-04 · Container query decides when the chat list fills the height
- Context: with `align-items: stretch` the panels are equal side by side, but the chat list also has to keep its own
  height (200–360px) when the row wraps (phone, narrow window, X-ray on), and CSS cannot tell "wrapped" directly.
- Options: (a) `contain: size` on the list (loses the 360px growth when wrapped); (b) JS that measures; (c) a container
  query on `.main-row` at 580px (card 300 + gap 20 + chat 260).
- Choice: (c). `.main-row` is `container-type: inline-size` and `@media (min-width: 768px) { @container (min-width: 580px)
  { .chat-list { flex: 1 1 0; max-height: none } } }`. The 768px media query matches the phone rule that forces the
  card to a full-width line. `align-items: flex-start` was removed (default stretch).
- Why: pure CSS, no JS; with `flex-basis: 0` the list adds only its 200px minimum to the panel's natural height, so a long
  conversation scrolls inside the list and never makes the panel taller than the calculator (checked with 8 answers:
  both 645.5px, list scrolls; with X-ray on the row wraps and the list is back to 360px).
- To change later: the 580px value if the card width (300px) or the chat `flex-basis` (260px) changes.

### Action log
#### FIX-01
- Reproduced: new e2e `FIX-01 ... (1280x720)` and `(390x844)` in `frontend/e2e/layout.spec.js` failed on the card width
  (`toBeLessThanOrEqual(1)`); the unit test failed because `displayFontStep` did not exist.
- Files: `frontend/src/styles.css` (`min-width: 0` on `.calculator-card`, also in the phone media query; font steps),
  `frontend/src/Calculator.jsx`, `frontend/src/calculator.js`, `frontend/src/calculator.test.js`, `frontend/e2e/layout.spec.js` (new).
- Decisions: FD-01, FD-02.
- Checks: `npm test` → 53 pass; `npm run build` OK; `npm run e2e` → 39 passed, 9 skipped (desktop + mobile).
  One earlier full run failed once in `responsive.spec.js` "rail and sidebar reach the bottom..." (Status card not fully
  in viewport); it passes on the base code, alone, twice, and in the next full run, so I treated it as flaky and did not change it.

#### FIX-02
- Reproduced: e2e `FIX-02: history rows stay inside the sidebar...` failed: row right edge 520.4 > content edge 316.5.
- Files: `frontend/src/styles.css`, `frontend/src/layout/Sidebar.jsx` (title attribute), `frontend/e2e/layout.spec.js`.
- Decisions: FD-03.
- Checks: `npm test` → 53 pass; `npm run build` OK; `npm run e2e` → 40 passed, 10 skipped.

#### FIX-03
- Reproduced: e2e `typing shows a live result preview...` failed: display text was `Ready to calculate12+3`;
  the unit test failed because `previewResult` did not exist.
- Files: `frontend/src/calculator.js`, `frontend/src/calculator.test.js`, `frontend/src/Calculator.jsx`,
  `frontend/src/i18n.js`, `frontend/e2e/calculator.spec.js`.
- Decisions: FD-04, FD-05. The existing e2e `an empty display has no hint text` is unchanged and still passes.
- Checks: `npm test` → 54 pass; `npm run build` OK; `npm run e2e` → 42 passed, 10 skipped.

#### FIX-04
- Reproduced: e2e `FIX-04: side by side...` failed: height difference 259px (limit 2px).
- Files: `frontend/src/styles.css`, `frontend/e2e/layout.spec.js`.
- Decisions: FD-06. The e2e uses `expect.poll` because the first full run failed once (heights read mid-layout);
  after that, two full runs were green.
- Checks: `npm test` → 54 pass; `npm run build` OK; `npm run e2e` → 43 passed (twice), desktop + mobile.
- Branch created from origin/main; the uncommitted docs came along and were committed first (ea9badb).

### Report
| Item | Result | Tests added | Before → after |
| --- | --- | --- | --- |
| FIX-01 | DONE. Fixed card width, font steps (large / medium / small), newest characters stay visible | unit `displayFontStep`; e2e at 1280×720 and 390×844 | card 300px → 2054px wide with 75 chars; now unchanged (±1px), no sideways scroll |
| FIX-02 | DONE. History rows inside the sidebar, expression ellipsis + tooltip, result wraps | e2e `FIX-02` | row right edge 520px → inside the 316px content edge |
| FIX-03 | DONE. Live `= result` preview, no repeated Ready hint | unit `previewResult`; e2e `typing shows a live result preview` | `Ready to calculate12+3` → `= 15` |
| FIX-04 | DONE. Equal panel heights side by side, chat list fills and scrolls; wrapped layout unchanged | e2e `FIX-04` | height difference 259px → 0 (both 645.5px) |

Totals: unit tests 45 → 54; e2e 38 → 43 passed (desktop + mobile; the new layout tests run on desktop only).
Docs: the four screenshots in `docs/screenshots/` were regenerated (`SCREENSHOTS=1 npx playwright test responsive -g screenshots`).
Only the frontend changed, so the backend, ai-service and Docker checks were not run.

Flaky tests seen (not changed): `responsive.spec.js` "rail and sidebar reach the bottom..." failed once in a full run,
and my own FIX-04 test failed once before I added `expect.poll`. Both passed on every rerun.

Noticed, not fixed (not in the queue): the sidebar title in the 1280px screenshot reads `Calculato` (cut off by the
`3 services` pill). Add it as a FIX item if you want it fixed.

### Needs human
- Say `publish batch 1` (Publish step, AGENTS.md 6b), or by hand: push `fix/batch-1-layout`, open the PR,
  merge with "Create a merge commit".
- If PR checks fail after ~2s with a billing message: merge on the local checks above and run the mirror by hand
  (AGENTS.md section 7).
- Ask the reviewing agent to check the live site (widths 1366, 1280, 390; a 60-digit input; a 30+ character history row).

### Review by the reviewing agent (2026-12-14)
- Unit tests re-run independently on the owner's machine: `node --test src/*.test.js src/xray/*.test.js` → 54 pass, 0 fail.
- Read the whole diff (`git diff origin/main..fix/batch-1-layout`): small, focused changes; no new dependencies; the
  accessible names the e2e tests use are unchanged. e2e and build were not re-run by the reviewer (no test browsers
  there); the counts above are Claude Code's.
- Looked at the new screenshots (1280, 390): panels have equal height side by side, nothing sticks out.
- Fixed in the docs: FD-03 to FD-06 had been written inside the batch template at the top of this file; moved here.
- "Sidebar title reads `Calculato`" is not a bug: Calculato is the product's name. No item.
- New queue items from this review: FIX-06 (flaky e2e `rail and sidebar reach the bottom`), FIX-07 (history tooltip
  shows `*` and `/` instead of `×` and `÷`).
- Publishing: from now on the owner says `publish batch 1` and Claude Code follows the Publish step (AGENTS.md 6b).

### Published
- PR: #44 https://github.com/EASS-PART-A-2026-X/calculator-app/pull/44 (checks failed after 2–3s with the billing message,
  so merged on the local checks: 54 unit, build OK, 43 e2e).
- Merge commit: `2ccc0e1` ("Create a merge commit").
- Mirror (by hand): `ac686a2..2ccc0e1  origin/main -> main` on `oriko9/calculator-app`.
- Live check (2026-12-15, headless browser on https://oriko9-calc-web.vercel.app): card width 300px (1280) and 358px (390)
  unchanged after 60 digits, no sideways scroll, `12+3` shows `= 15`, panel heights 650.5 / 650.5px at 1280.
- Docs follow-up: the doc edits from the review (publish step, FIX-06/07 queue, this log) were committed on a separate
  branch `docs/publish-step-and-fix-queue` (PR #45) after the merge, instead of on the batch branch before the push
  (Publish step 1). No harm to the code; PR #45 still has to be merged and mirrored. (Noted by the reviewing agent.)

### Live review by the reviewing agent (2026-12-15)
Checked on https://oriko9-calc-web.vercel.app in the owner's Chrome (pages of 1366×768, 1280×720 and 390×844):
| Check | 1366 | 1280 | 390 |
| --- | --- | --- | --- |
| Card width: empty / 60 digits | 300 / 300 | 300 / 300 | 343 / 343 |
| Sideways page scroll | none | none | none |
| Newest digits in view (output scrolled to the end) | yes | yes | yes |
| Font: short / 60 digits | 44px / 20px | 44px / 20px | 35px / 20px |
| `12+3` preview | `= 15` | `= 15` | `= 15` |
| History rows outside the sidebar / clipped results | 0 of 5 / 0 | 0 of 5 / 0 | 0 of 5 / 0 |
| Chat panel height = card height | yes (645–650) | yes | not side by side (by design) |
- Found: the card height moves 637–650px while typing at desktop widths → new item FIX-08.
- All three Vercel projects show `2ccc0e1` as Ready (Production); `/api/health` 200 and AI parse 200
  (`divide 144 by 12` → divide 144, 12) during the review.

---

## Batch 2 — flaky test, tooltip, display height
- Date: 2026-12-15 · Branch: fix/batch-2-flaky-tooltip-height · Base: origin/main 1ae86af (PR #45 was already merged;
  the pending doc edits were committed first as `bd22cd0`, so they ride along in this batch's PR)

### Status
| Item | Status | Commit |
| --- | --- | --- |
| FIX-06 | BLOCKED (cannot reproduce) | none |
| FIX-07 | DONE | 8cca9bd |
| FIX-08 | DONE | 7823952 |

### Decisions
### FD-07 · FIX-06 · Not changed: cannot reproduce
- Context: the item asks for a test that waits for a stable layout, but the failure never happened in this batch.
- Options: (a) harden the test anyway, unproven; (b) follow FIXES.md section 2 and mark it BLOCKED.
- Choice: (b). No code change.
- Why: a fix that cannot be shown to fix anything is a guess, and the process says to block and log.
- To change later: if it fails again, keep the failure message and the test's measurements (`pageHeight`, `rail`,
  `sidebar`, the Status card's viewport ratio), then add `await page.evaluate(() => document.fonts.ready)` and an
  `expect.poll` around the measurements in `frontend/e2e/responsive.spec.js`.

### FD-08 · FIX-08 · Fixed display height instead of min-height
- Context: card height was 645px empty, 650px with the preview line, 637px at the smallest font (FIX-08).
- Options: (a) keep `min-height: 104px` and only fix the line heights; (b) `height: 104px` plus fixed line heights.
- Choice: (b) in `frontend/src/styles.css`: `.display { height: 104px }`, `.display output { line-height: 1.2 }`,
  `.expression-preview { height: 1.2em; line-height: 1.2 }`.
- Why: the largest content is 44px × 1.2 + 12.5px × 1.2 ≈ 68px, inside the 72px content box (104 − 2 × 16 padding),
  so the height can never depend on the text; 104px is the old minimum, so the empty layout is unchanged.
- To change later: if the display font grows (`--font-size-display`), raise `height` so 1.2 × font + preview ≤ height − 32px.

### Action log
#### FIX-06
- Reproduced: no. `npx playwright test responsive -g "rail and sidebar" --project=desktop`:
  `--repeat-each=20 --workers=4` → 20/20 passed; `--repeat-each=40 --workers=8` → 40/40 passed;
  `--repeat-each=60 --workers=12` → failures, but only at the earlier wait ("No saved calculations yet." not found,
  the stack overloaded), not the reported "Status card not fully in viewport". Not the same failure, so not counted.
- Files: none. Decisions: FD-07.
#### FIX-07
- Reproduced: new e2e `FIX-07: a history row's tooltip shows the same symbols as the row` failed (`title` was `6*7/3`).
- Files: `frontend/src/layout/Sidebar.jsx` (the converted text is computed once and used for text and `title`),
  `frontend/e2e/layout.spec.js`. Decisions: none beyond the item.
- Checks: the new test passes.
#### FIX-08
- Reproduced: new e2e `FIX-08: the calculator card keeps its height whatever is typed` failed (5px difference at `12+3`).
- Files: `frontend/src/styles.css`, `frontend/e2e/layout.spec.js`. Decisions: FD-08.
- Checks: `npx playwright test layout --project=desktop` → 6/6 (after one unrelated flake, see below).
#### Whole batch
- `npm test` → 54/54 · `npm run build` → ok · `npm run e2e` (desktop + mobile) → 45 passed, 13 skipped (desktop-only
  tests on the mobile project).

### Report
| Item | Result | Tests added | Before → after |
| --- | --- | --- | --- |
| FIX-06 | BLOCKED, not reproducible in 120 runs | 0 | n/a |
| FIX-07 | Tooltip shows `6×7÷3` like the row | 1 e2e | `title` `6*7/3` → `6×7÷3` |
| FIX-08 | Display has one height | 1 e2e | card height jump 5px (645 / 650 / 637) → ≤ 1px |

Noticed, not fixed: in one run the FIX-01 test (`layout.spec.js`, the "newest digits in view" check) failed once with
`atEnd = false`, then passed 12/12 on repeat. It reads the scroll position right after the text appears. Candidate for
a new queue item if it comes back.

### Needs human
- Say `publish batch 2` (Publish step, AGENTS.md 6b). The mirror is also behind: `oriko9/calculator-app` main is
  `2ccc0e1`, `origin/main` is `1ae86af` (docs only).
- Decide whether FIX-06 stays BLOCKED (waits for a new failure log) or gets the unproven hardening from FD-07.
- Ask the reviewing agent to check the live site (FIX-07 tooltip, FIX-08 height).

### Published
- PR #46 https://github.com/EASS-PART-A-2026-X/calculator-app/pull/46, merged with a merge commit `7ebf38b` (2026-12-15).
- PR checks failed after ~3s: annotation "The job was not started because recent account payments have failed or your
  spending limit needs to be increased" (AGENTS.md section 7). Merged on the green local checks above.
- Mirror by hand: `2ccc0e1..7ebf38b  origin/main -> main` on `oriko9/calculator-app` (also brought PR #45's docs
  merge `1ae86af` along).
- Checked on the live site by the reviewing agent (2026-12-15): card height is the same for an empty display, `12+3`
  and 60 digits (637.2px at 1366×768 and 1280×720, 625.2px at 390×844); every history row's tooltip equals its
  visible text (5 of 5, with `×`).

---

## Batch 3 — CI minutes
- Date: 2026-12-15 · Branch: fix/batch-3-ci-minutes · Base: origin/main 7ebf38b (the start-up step carried batch 2's
  `### Published` commit and the owner's doc edits of 2026-12-15 onto this branch: `59c291d`, `98fcc2a`)

### Status
| Item | Status | Commit |
| --- | --- | --- |
| FIX-09 | DONE | 96068e7 |

### Decisions
### FD-09 · FIX-09 · Job-level `if` leaves a skipped run in the mirror
- Context: the item wants no `mirror` run in the personal repo. A workflow's `on:` cannot filter by repository.
- Options: (a) `if: github.repository == '...'` on the job; (b) delete the workflow in the personal repo (never edit
  it by hand: every push overwrites it); (c) a repository variable switch.
- Choice: (a) in `.github/workflows/mirror.yml`.
- Why: a job skipped by `if` never gets a runner, so it costs no minutes. The run still appears in the Actions list,
  marked "skipped". That is the closest the item allows, so this is a small deviation from "no run appears".
- To change later: the repository name is in that one line; change it if the course repo moves.

### FD-10 · FIX-09 · Docs-only merges start no CI in the mirror
- Context: with `paths-ignore`, a push to `main` that changes only `docs/**` or `*.md` starts no CI run, so Publish
  step 7 (AGENTS.md 6b) finds no new run for a docs-only batch.
- Choice: no workflow change. For a docs-only batch the PR comment says "CI skipped: docs only". This batch changes
  workflow files, so its own merge does start CI in the mirror.
- To change later: remove `paths-ignore` from `ci.yml` (both triggers).

### Action log
#### FIX-09
- Reproduced: n/a (a configuration item). Acceptance is the YAML check.
- Files: `.github/workflows/ci.yml` (`push` only on `main`, `paths-ignore` on both triggers; tag pushes and other
  branches no longer match), `.github/workflows/mirror.yml` (job `if`). Jobs and steps are untouched. Decisions: FD-09, FD-10.
- Checks: `uvx --with pyyaml python -c "...safe_load..."` on both files → ok; parsed `on:` shows
  `push.branches=[main]` and `paths-ignore` on both triggers. No service code changed, so no service checks apply.
- Expected effect (not measured yet): a PR branch push runs CI once instead of twice; tag and docs-only pushes run
  nothing. Measured after the merge: see Published.

### Report
| Item | Result | Tests added | Before → after |
| --- | --- | --- | --- |
| FIX-09 | CI only for PRs and `main` pushes, docs-only changes skipped, mirror job only in the course repo | 0 (YAML parse) | up to 3 CI runs per PR cycle, ~8 billed min each → 1 |

### Needs human
- Nothing new. Course org Actions billing still needs the lecturer (AGENTS.md section 7).

### Published
- PR #47 https://github.com/EASS-PART-A-2026-X/calculator-app/pull/47 · 2026-12-15 · local checks: both workflow files
  parse as YAML (no service code changed, so no service checks apply).
- PR checks: failed after ~3 s, the known org billing failure (AGENTS.md section 7), not the code. First sign of
  FIX-09 working: pushing the branch started no CI run of its own, only the `pull_request` run (before: two runs).
- Merged on the local checks above (after the merge, in a PR comment: merge sha, mirror line, CI on the mirror).

---

## Batch 4 — Status card and enforced CSP
- Date: 2026-12-17 · Branch: fix/batch-4-csp-status-card · Base: origin/main a4abc53
- Done by the reviewing agent (Claude in the claude.ai app, working in a Linux copy of the repo), at the owner's
  request to finish FIX-05 and the CSP follow-up end to end.

### Status
| Item | Status | Commit |
| --- | --- | --- |
| FIX-05 | DONE | 800589c |
| FIX-10 | DONE | 01b3d84 |

### Decisions
### FD-11 · FIX-05 · A sticky Status card, wide screens only
- Context: the owner asked for the Status card to be visible on short screens. Measured on `main` (5 history rows,
  empty Saved list): the sidebar is 1078px tall at 1280×720, 1366×768 and 1440×900, so the card started at y=939,
  below the fold up to a 1080px-tall window. The history is capped at 5 rows (`HISTORY_LIMIT`).
- Options: (a) a scrolling history list (no help: 5 rows are only ~190px); (b) collapse the Saved form (hides the
  main CRUD form, and the e2e tests use its fields); (c) `position: sticky; bottom` on the Status card; (d) make the
  whole sidebar sticky with its own scroll (goes against the Run 3 choice that the sidebar grows with the page, and
  breaks the "rail and sidebar reach the bottom" test).
- Choice: (c) in `frontend/src/styles.css`, inside `@media (min-width: 1024px)`: `.status-card { position: sticky;
  bottom: 16px; z-index: 1; background; box-shadow }`. The sidebar is the card's containing block and runs the full
  page height, so the card rides at the window bottom while scrolling and lands in its own place at the end.
- Why: one CSS rule, no markup or test-name changes, and the sidebar keeps growing with the page. While it rides,
  it covers the sidebar content under it (the bottom of the Saved section); scrolling to the end uncovers everything.
- To change later: delete that media block. Narrow screens are excluded on purpose: there the sidebar is below the
  main area and the phone rail is fixed at the bottom.

### FD-12 · FIX-10 · Enforce the same policy, no changes to it
- Context: the live check found nothing outside the policy (every host in use is allowed; no report-only messages).
- Choice: only the header name changes, in `frontend/vercel.json` and `frontend/nginx-security-headers.conf`; the
  nginx comment now says a new outside host must be added in both files.
- To change later: rename the header back to `Content-Security-Policy-Report-Only` in both files to debug a new host.

### Action log
#### FIX-05
- Reproduced: new e2e `FIX-05: the Status card is visible without scrolling on a short screen` (1366×768 and
  1280×720, 5 history rows; checks at the top, after a 200px scroll and at the bottom, where the card must sit below
  `#saved`) failed on both sizes with "viewport ratio 0".
- Files: `frontend/src/styles.css`, `frontend/e2e/layout.spec.js`. Decision: FD-11.
- Checks: the new test passes (2/2); screenshots at 1366×768 (top, mid-scroll, X-ray on) looked right.

#### FIX-10
- Live check before the change (built-in browser, https://oriko9-calc-web.vercel.app): typed `1+2=`, asked "divide
  144 by 12", turned X-ray on, saved 7 + 5 (deleted afterwards). Console: no CSP messages. Resource origins:
  `'self'`, `fonts.googleapis.com`, `eu-assets.i.posthog.com`, `eu.i.posthog.com`; PostHog requests 200.
  (The pane's one console error, a failed service-worker registration, comes from the built-in browser itself:
  `/sw.js` answers 200 with `application/javascript`; not related to the CSP.)
- Files: `frontend/vercel.json`, `frontend/nginx-security-headers.conf`. Decision: FD-12.
- Checks: `vercel.json` parses (5 header keys, the last is `Content-Security-Policy`). One-off Playwright run (not
  added to `npm run e2e`) that put the enforced header on every response of the preview server, then saved, asked
  the bot and turned X-ray on: 0 `securitypolicyviolation` events, 0 console errors, fonts Inter and JetBrains Mono
  loaded. Docker is not available where this batch ran, so the nginx file was checked by reading it, not by Compose
  (the change is the header name only).

#### Full checks (frontend; no backend or ai-service code changed)
- `npm test` 64 pass / 0 fail · `npm run build` ok · `npx playwright test` 51 passed, 15 skipped (before: 49 passed,
  13 skipped; the 2 new FIX-05 tests run on desktop and are skipped on mobile).

### Report
| Item | Result | Tests added | Before → after |
| --- | --- | --- | --- |
| FIX-05 | Status card always visible on wide screens | 2 e2e (1366×768, 1280×720) | card at y=939 in a 768px window → in view at top, mid-scroll and bottom |
| FIX-10 | CSP enforced | 0 (one-off run, 0 violations) | `Content-Security-Policy-Report-Only` → `Content-Security-Policy` |

### Needs human
- ~~Publish~~ **DONE 2026-12-20** from the owner's machine (Claude Code), see `### Published` below.
- After the deploy: the live site must send `Content-Security-Policy`, and the console must stay clean with PostHog
  loaded (the reviewing agent re-checks).

### Published
- PR #50 <https://github.com/EASS-PART-A-2026-X/calculator-app/pull/50>, 2026-12-20, branch `fix/batch-4-csp-status-card`
  (commits `800589c`, `01b3d84`, `a2c7ec9` on base `a4abc53`), published by Claude Code on the owner's Windows machine.
- Local checks re-run there before the push (all green, same counts as above): `npm test` 64 pass / 0 fail ·
  `npm run build` ok · `npm run e2e` 51 passed, 15 skipped.
- The gap noted in FIX-10 (nginx not checked with Compose) is closed: `docker compose up --build --wait` (3 healthy);
  `curl -sI` on `/` and `/sw.js` shows `Content-Security-Policy: default-src 'self'; ...` (enforced) and `/sw.js` keeps
  `Cache-Control: no-cache`. One-off Playwright run against http://127.0.0.1:8501 (type `7*6=`, save 8 + 5, open Ask
  the bot, X-ray on): 0 `securitypolicyviolation` events, 0 console messages, 0 failed requests, fonts Inter and
  JetBrains Mono loaded. Then `docker compose down -v`.
- PR checks in the course org: all 7 passed (Lint backend, Lint ai-service, Backend tests, AI service tests, Frontend
  unit tests and build, Browser e2e 1m6s, Docker Compose integration 49s), run
  <https://github.com/EASS-PART-A-2026-X/calculator-app/actions/runs/50667472460>.

---

## Batch 5 — Edit form under the Status card
- Date: 2026-12-24 · Branch: fix/batch-5-edit-form-status-card · Base: origin/main 20a6072
- Done by the reviewing agent in a Linux copy of the repo (no GitHub credentials there).

### Status
| Item | Status | Commit |
| --- | --- | --- |
| FIX-11 | DONE | 7fb797e |

### Decisions
### FD-13 · FIX-11 · Turn the sticky card off only while editing
- Context: FIX-05 makes the Status card stick to the window bottom on wide screens; an open edit form (taller than
  the add form) ends right where the card rides, so its buttons are covered.
- Options: (a) no sticky card below some window height (undoes FIX-05 on 768px screens, the case it was made for);
  (b) extra bottom padding in the sidebar (the card still rides over the form while it is open); (c) no sticky card
  while an edit form is open.
- Choice: (c), one rule in `frontend/src/styles.css`: `.sidebar:has(.saved-edit) .status-card { position: static }`.
- Why: the card is pinned for a quick look at service health; while a row is edited the form matters more, and
  the card is back the moment the edit is saved or cancelled. `:has()` works in every current browser.
- To change later: delete that one rule.

### Action log
#### FIX-11
- Reproduced: new e2e `FIX-11: an open edit form is never covered by the Status card (1366x768)` failed
  (`elementFromPoint` at the centre of "Save changes" was inside the Status card).
- Files: `frontend/src/styles.css`, `frontend/e2e/layout.spec.js`. Decision: FD-13.
- Checks: `npm test` 64 pass / 0 fail · `npm run build` ok · `npx playwright test` 52 passed, 16 skipped
  (before: 51 passed, 15 skipped; the new test runs on desktop, skipped on mobile). FIX-05 tests still pass.

### Report
| Item | Result | Tests added | Before → after |
| --- | --- | --- | --- |
| FIX-11 | Edit form buttons never covered | 1 e2e | "Save changes" under the card at 1366×768 → on top, clickable |

### Needs human
- Done on the owner's machine (2026-12-24, see Published below): publish from the owner's machine (AGENTS.md 6b): push `fix/batch-5-edit-form-status-card`, PR, merge, mirror, CI.

### Published
- PR #51 https://github.com/EASS-PART-A-2026-X/calculator-app/pull/51 · 2026-12-24 · local checks re-run on the
  owner's machine: `npm test` 0 fail · `npm run build` ok · Playwright 52 passed, 16 skipped.
- PR checks: all 7 jobs passed (run https://github.com/EASS-PART-A-2026-X/calculator-app/actions/runs/51590659744).
- After the merge, a PR comment records the merge sha, the mirror line and CI on the mirror.
