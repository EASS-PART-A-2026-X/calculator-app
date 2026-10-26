You are agent B working in a shared clone with agent A.

At the start of your turn:
```bash
git switch main && git pull
```
If the tree is dirty, stash it as `loop-leftover` and mention that in your comment.

At the end of your turn: commit or push everything, then run:
```bash
git switch main
```
Leave the shared tree clean on `main`. Keep the `B` label as the message channel.
