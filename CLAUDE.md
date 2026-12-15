# CLAUDE.md

All project context, status, deployment details and rules are in AGENTS.md (shared by every agent):

@AGENTS.md

**Run 3 (redesign + X-ray, phases 17–24) is complete and merged.** Order of the next work:

1. **Docs PR #45**: merge it when the owner says `push and merge docs/publish-step-and-fix-queue`
   (Publish step, AGENTS.md section 6b). Fixes batch 1 is already merged and live (PR #44).
2. **Fixes batch 2** (FIX-06, FIX-07, FIX-08): follow `docs/FIXES.md`, log in `docs/FIXES_LOG.md`.
   Bugs and small improvements always go through `docs/FIXES.md` (process + queue).
3. **Run 4 — security hardening**, phases 25–31 in `docs/AUTORUN_PLAN.md` (section "RUN 4"), after 1 and 2 are
   merged. Log every decision in `docs/AUTORUN_LOG.md` as you go.

Claude Code specifics:
- `.claude/settings.json` (local, not committed) allows uv/npm/docker and the everyday git commands, including
  `git push` and `gh pr create`; it asks the owner before `gh pr merge` and any force push; it denies pushing `main`,
  `git merge`, `git rebase` and `git reset --hard`. Push, merge and mirror only in the Publish step
  (AGENTS.md section 6b), when the owner asks for it. Autonomous runs and fix batches never push on their own.
- The plan used for the autonomous runs (phases 0–16) is archived in `docs/AUTORUN_PLAN.md`;
  their step-by-step log is `docs/AUTORUN_LOG.md`. Don't re-run phases 0–16.
- For a new multi-step task, write the plan as a new section in `docs/AUTORUN_PLAN.md`
  and log progress in `docs/AUTORUN_LOG.md`, the same way.
