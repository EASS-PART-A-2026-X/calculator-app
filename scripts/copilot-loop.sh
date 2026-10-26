#!/usr/bin/env bash
set -eu

: "${REPO:?Set REPO to owner/name before starting the loop}"
: "${GH:=gh}"
: "${COPILOT:=copilot}"
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)

for i in $(seq 1 100); do
  for AGENT in A B; do
    labels="$("$GH" issue list -R "$REPO" -l loop --state all --json labels -q '.[0].labels[].name')"
    printf '%s\n' "$labels" | grep -q '^loop-done$' && exit 0
    if printf '%s\n' "$labels" | grep -q "^turn:$AGENT$"; then
      "$COPILOT" -p "$(cat "$ROOT_DIR/$AGENT.md") iter=$i" --allow-all-tools
    fi
  done
done
