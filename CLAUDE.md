# CLAUDE.md

All project context, status, deployment details and rules are in AGENTS.md (shared by every agent):

@AGENTS.md

**Run 3 (redesign + X-ray, phases 17–24) is complete and merged.** Order of the next work:

1. **Fixes batch 1** (layout bugs FIX-01 to FIX-04): follow `docs/FIXES.md`, log in `docs/FIXES_LOG.md`.
   Bugs and small improvements always go through `docs/FIXES.md` (process + queue).
2. **Run 4 — security hardening**, phases 25–31 in `docs/AUTORUN_PLAN.md` (section "RUN 4"), only after the
   fixes batch is merged. Log every decision in `docs/AUTORUN_LOG.md` as you go.

Claude Code specifics:
- `.claude/settings.json` (local, not committed) allows uv/npm/docker/git commands and denies `git push`,
  `git merge`, `git rebase` and `git reset --hard`. The owner pushes and merges himself.
- The plan used for the autonomous runs (phases 0–16) is archived in `docs/AUTORUN_PLAN.md`;
  their step-by-step log is `docs/AUTORUN_LOG.md`. Don't re-run phases 0–16.
- For a new multi-step task, write the plan as a new section in `docs/AUTORUN_PLAN.md`
  and log progress in `docs/AUTORUN_LOG.md`, the same way.
