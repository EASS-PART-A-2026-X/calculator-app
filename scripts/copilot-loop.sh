#!/usr/bin/env bash
set -euo pipefail

: "${REPO:?Set REPO to owner/name before starting the loop}"

for i in $(seq 1 100); do
  for AGENT in A B; do
    labels="$(gh issue list -R "$REPO" -l loop --state all --json labels -q '.[0].labels[].name')"
    grep -q '^loop-done$' <<<"$labels" && exit 0
    if grep -q "^turn:$AGENT$" <<<"$labels"; then
      copilot -p "$(cat "$AGENT.md") iter=$i" --allow-all-tools
    fi
  done
done
