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
- Say `publish batch N` (Publish step, AGENTS.md 6b), or by hand: push `fix/batch-N-<topic>`, open the PR,
  merge with "Create a merge commit".
- If PR checks fail after ~2s with a billing message: merge on the local checks above and run the mirror by hand
  (AGENTS.md section 7).
- Ask the reviewing agent to check the live site.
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
