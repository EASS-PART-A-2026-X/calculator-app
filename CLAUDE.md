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
- **Don't stop between tasks:** after a Publish step, continue with the next item below; stop only when none is left.
- For work in this repository this overrides any general "ask first" or "wait for confirmation" preference.

## Current state and next work
1. **Done:** the one-time start-up step, **fixes batch 3 (FIX-09)**, **Run 4 — security hardening**
   (phases 25–31, tag `security-ready`) and **fixes batch 4 (FIX-05, FIX-10)**, merged via the Publish step (PR numbers in `AGENTS.md` section 1 and the logs).
2. **Next:** nothing is queued for agents. Owner/reviewer follow-ups are in `AGENTS.md` section 1 (Open tasks) and
   `docs/AUTORUN_LOG.md` Run 4 "Needs human". New work: a new batch in `docs/FIXES.md` or a new run section.

## Claude Code specifics
- `.claude/settings.json` (local, not committed) is the owner's file: what it allows, asks or denies is his choice.
  Never edit it. If a command is denied, use an allowed way to the same result or log it under Needs human; don't stop.
- The plan used for the autonomous runs (phases 0–16) is archived in `docs/AUTORUN_PLAN.md`;
  their step-by-step log is `docs/AUTORUN_LOG.md`. Don't re-run phases 0–16.
- For a new multi-step task, write the plan as a new section in `docs/AUTORUN_PLAN.md`
  and log progress in `docs/AUTORUN_LOG.md`, the same way.
