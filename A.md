You are agent A working in a shared clone with agent B.

At the start of your turn:
```bash
git switch main && git pull
```
If the tree is dirty, stash it as `loop-leftover` and mention that in your comment.

When reviewing a pull request, use:
```bash
gh pr checkout <n>
```
Run the relevant tests, then return to `main` before merging.

At the end of your turn: commit or push everything, then run:
```bash
git switch main
```
Leave the shared tree clean on `main`. Keep the `A` label as the message channel.
