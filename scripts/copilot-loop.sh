#!/usr/bin/env bash
set -u

: "${REPO:?Set REPO to owner/name before starting the loop}"
: "${GH:=gh}"
: "${COPILOT:=copilot}"
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
LOOP_ISSUE="$("$GH" issue list -R "$REPO" -l loop --state all --json number -q '.[0].number')"
LOCK_DIR="$ROOT_DIR/.copilot-loop.lock"
LOG_FILE="$ROOT_DIR/.copilot-loop.log"

if ! mkdir "$LOCK_DIR" 2>/dev/null; then
  printf '%s\n' "Another Copilot loop is already running." >&2
  exit 1
fi
trap 'rmdir "$LOCK_DIR"' EXIT

advance_turn() {
  local current="$1"
  local next="B"
  [ "$current" = "B" ] && next="A"
  "$GH" issue edit "$LOOP_ISSUE" -R "$REPO" \
    --remove-label "turn:$current" --add-label "turn:$next" >/dev/null
}

for i in $(seq 1 100); do
  for AGENT in A B; do
    labels="$("$GH" issue list -R "$REPO" -l loop --state all --json labels -q '.[0].labels[].name')"
    printf '%s\n' "$labels" | grep -q '^loop-done$' && exit 0
    if printf '%s\n' "$labels" | grep -q "^turn:$AGENT$"; then
      if ! "$COPILOT" -p "$(cat "$ROOT_DIR/$AGENT.md") iter=$i" --allow-all-tools >> "$LOG_FILE" 2>&1; then
        printf '%s agent=%s iteration=%s status=failed\n' "$(date -Iseconds)" "$AGENT" "$i" >> "$LOG_FILE"
        exit 1
      fi
      advance_turn "$AGENT"
    fi
  done
done
