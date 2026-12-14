# CLAUDE.md

All project context, status, deployment details and rules are in AGENTS.md (shared by every agent):

@AGENTS.md

**Run 3 (redesign + X-ray, phases 17–24) is complete on branch `autorun/redesign` (tag `redesign-ready`); the owner pushes and merges.**

Claude Code specifics:
- `.claude/settings.json` (local, not committed) allows uv/npm/docker/git commands and denies `git push`,
  `git merge`, `git rebase` and `git reset --hard`. The owner pushes and merges himself.
- The plan used for the autonomous runs (phases 0–16) is archived in `docs/AUTORUN_PLAN.md`;
  their step-by-step log is `docs/AUTORUN_LOG.md`. Don't re-run phases 0–16.
- For a new multi-step task, write the plan as a new section in `docs/AUTORUN_PLAN.md`
  and log progress in `docs/AUTORUN_LOG.md`, the same way.
