#!/usr/bin/env bash
# Switch autopilot provider on the fly or inspect current provider state.
# Usage: .workflow/scripts/autopilot-switch.sh [auto|agy|claude|status]
set -uo pipefail

SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MAIN="$(cd "$SCRIPTS/../.." && pwd)"
COMMON="$(git -C "$MAIN" rev-parse --path-format=absolute --git-common-dir)"
LOCKS="$COMMON/workflow-locks"
mkdir -p "$LOCKS"

MODE="${1:-status}"

show_status() {
  local override="(none)"
  [[ -s "$LOCKS/autopilot-provider" ]] && override="$(tr -d '[:space:]' < "$LOCKS/autopilot-provider")"
  local limited="no"
  if [[ -f "$LOCKS/autopilot-weekly-limit" ]]; then
    limited="yes (weekly limit)"
  elif [[ -s "$LOCKS/autopilot-claude-limited" ]]; then
    local until now
    until="$(tr -d '[:space:]' < "$LOCKS/autopilot-claude-limited")"
    now="$(date +%s)"
    if [[ "$until" =~ ^[0-9]+$ ]] && (( until > now )); then
      limited="yes (resets in $(( (until - now + 59) / 60 )) min, epoch $until)"
    fi
  fi
  echo "Autopilot provider status:"
  echo "  override file : $override"
  echo "  claude limited: $limited"
  if [[ -f "$LOCKS/autopilot.json" ]]; then
    echo "  autopilot.json: $(tr '\n' ' ' < "$LOCKS/autopilot.json")"
  fi
  echo "  active lanes  : $(ls "$LOCKS/lanes" 2>/dev/null | tr '\n' ' ' || echo none)"
}

case "$MODE" in
  status)
    show_status
    ;;
  auto|agy|claude)
    echo "$MODE" > "$LOCKS/autopilot-provider"
    if [[ "$MODE" == "claude" ]]; then
      rm -f "$LOCKS/autopilot-claude-limited" "$LOCKS/autopilot-weekly-limit"
    fi
    echo "Switched autopilot provider to: $MODE"
    show_status
    ;;
  -h|--help)
    sed -n 2,3p "$0"
    ;;
  *)
    echo "Usage: $0 [auto|agy|claude|status]" >&2
    exit 1
    ;;
esac
