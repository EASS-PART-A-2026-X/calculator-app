# CLAUDE.md

All project context, status, deployment details and rules are in AGENTS.md (shared by every agent):

@AGENTS.md

## Working mode (owner's decision, 2026-12-15) — read this first
- **Work autonomously. Don't ask the owner questions and don't wait for a "go".** Follow AGENTS.md and the task's plan;
  when you have to choose, choose the option that fits them best, log it as a decision, and keep going to the end.
- **Something only the owner can do** (a password, a verification code, a payment, a setting in a cloud dashboard,
  a `PARKED` item): skip it, write it under "Needs human", and continue with everything else.
- **Deviating from the docs** is allowed only when following them is impossible or clearly wrong. Do it and log a
  decision whose title starts with `Deviation:` (what the docs say, what you did, why).
- **Always finish by publishing:** commit, push, PR, merge commit, mirror, CI evidence — the Publish step in
  AGENTS.md section 6b, automatically at the end of every fix batch and every run (only with green local checks).
- For work in this repository this overrides any general "ask first" or "wait for confirmation" preference.

## Current state and next work
1. **One-time start-up step (next session).** Not on `main` yet: local commit `7a10351` on
   `fix/batch-2-flaky-tooltip-height` (batch 2 `### Published` record and status) and the owner's uncommitted doc
   edits of 2026-12-15 (this file, `AGENTS.md`, `docs/FIXES.md`, `docs/FIXES_LOG.md`, `docs/AUTORUN_PLAN.md`).
   Carry them into the next branch: `git stash -u`, `git fetch origin`,
   `git switch -c fix/batch-3-ci-minutes origin/main`, `git cherry-pick 7a10351`, `git stash pop` (resolve keeping
   both sides), then commit `docs: autonomous mode, publish step, CI findings`.
2. **Fixes batch 3 — FIX-09** (CI spends more Actions minutes than needed), on that branch. Follow `docs/FIXES.md`;
   it publishes automatically at the end.
3. **Run 4 — security hardening**, phases 25–31 in `docs/AUTORUN_PLAN.md` (section "RUN 4"), after batch 3 is merged.
   Log every decision in `docs/AUTORUN_LOG.md` as you go; it publishes automatically at the end.

## Claude Code specifics
- `.claude/settings.json` (local, not committed) is the owner's file: what it allows, asks or denies is his choice.
  Never edit it. If a command is denied, use an allowed way to the same result or log it under Needs human; don't stop.
- The plan used for the autonomous runs (phases 0–16) is archived in `docs/AUTORUN_PLAN.md`;
  their step-by-step log is `docs/AUTORUN_LOG.md`. Don't re-run phases 0–16.
- For a new multi-step task, write the plan as a new section in `docs/AUTORUN_PLAN.md`
  and log progress in `docs/AUTORUN_LOG.md`, the same way.
