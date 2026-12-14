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
- Push `fix/batch-N-<topic>`, open the PR, merge with "Create a merge commit".
- If PR checks fail after ~2s with a billing message: merge on the local checks above and run the mirror by hand
  (AGENTS.md section 7).
- Ask the reviewing agent to check the live site.
```

---

(No batches yet. Batch 1 will be `fix/batch-1-layout` with FIX-01 to FIX-04.)
