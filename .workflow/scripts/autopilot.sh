#!/usr/bin/env bash
# Autopilot LANE: keeps claiming the next ready story and runs it in a FRESH headless session
# (`claude -p "/autopilot-story <TICKET>"`, automatically failing over to Antigravity CLI `agy`
# with Gemini 4 Neon at high effort when Claude hits a usage/rate limit), until the backlog is
# done, the time/story limit is hit, or .workflow/STOP exists.
#
# Started by .workflow/scripts/autopilot-start.sh (one lane per herdr pane). Run it yourself.
# Usage: autopilot.sh <lane-number>
set -uo pipefail

LANE="${1:-1}"
SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MAIN="$(cd "$SCRIPTS/../.." && pwd)"
COMMON="$(git -C "$MAIN" rev-parse --path-format=absolute --git-common-dir)"
LOCKS="$COMMON/workflow-locks"
CFG="$LOCKS/autopilot.json"
LOGDIR="$MAIN/.workflow/autopilot/logs"

model_cfg() {
  python3 -c 'import json,sys
try:
    v = json.load(open(sys.argv[1])).get("workflow", {}).get(sys.argv[2])
    print("" if v is None else v)
except Exception:
    print("")' "$MAIN/.workflow/models.json" "$1"
}

cfg() {
  python3 -c 'import json,sys
try:
    v = json.load(open(sys.argv[1])).get(sys.argv[2], "")
    print("" if v is None else v)
except Exception:
    print("")' "$CFG" "$1"
}

MAX_TURNS="${AUTOPILOT_MAX_TURNS:-$(model_cfg autopilot_max_turns)}"
MAX_TURNS="${MAX_TURNS:-300}"
AGY_MODEL="${AUTOPILOT_AGY_MODEL:-$(cfg agy_model)}"
AGY_MODEL="${AGY_MODEL:-$(model_cfg autopilot_agy_model)}"
AGY_MODEL="${AGY_MODEL:-gemini-4-neon-high}"
AGY_EFFORT="${AUTOPILOT_AGY_EFFORT:-$(cfg agy_effort)}"
AGY_EFFORT="${AGY_EFFORT:-$(model_cfg autopilot_agy_effort)}"
AGY_EFFORT="${AGY_EFFORT:-high}"
FAILOVER_SECS="${AUTOPILOT_RATELIMIT_FAILOVER_SECONDS:-$(model_cfg autopilot_ratelimit_failover_seconds)}"
FAILOVER_SECS="${FAILOVER_SECS:-60}"

mkdir -p "$LOGDIR" "$LOCKS/lanes"

# Stay on the subscription (with ANTHROPIC_API_KEY set, -p bills the API) and tell every hook
# this is an unattended run (silent notifications, autopilot guards, stop gate).
unset ANTHROPIC_API_KEY
export WORKFLOW_AUTOPILOT=1

if [[ "$(uname -s)" == "Darwin" ]] && command -v caffeinate >/dev/null; then
  caffeinate -imsu -w $$ &
fi

say_lane() { printf '\n\033[1;36m[lane %s %s]\033[0m %s\n' "$LANE" "$(date +%H:%M)" "$*"; }

agy_available() { command -v agy >/dev/null 2>&1; }
claude_available() { command -v claude >/dev/null 2>&1; }

desired_provider() {
  local p=""
  if [[ -s "$LOCKS/autopilot-provider" ]]; then
    p="$(tr -d '[:space:]' < "$LOCKS/autopilot-provider" 2>/dev/null || true)"
  fi
  [[ -z "$p" ]] && p="${AUTOPILOT_PROVIDER:-}"
  [[ -z "$p" ]] && p="$(cfg provider)"
  [[ -z "$p" ]] && p="$(model_cfg autopilot_provider)"
  [[ -z "$p" ]] && p="auto"
  echo "$p"
}

can_fallback_to_agy() {
  local p; p="$(desired_provider)"
  [[ "$p" != "claude" ]] && agy_available
}

claude_is_limited() {
  [[ -f "$LOCKS/autopilot-weekly-limit" ]] && return 0
  [[ -s "$LOCKS/autopilot-claude-limited" ]] || return 1
  local until now
  until="$(tr -d '[:space:]' < "$LOCKS/autopilot-claude-limited" 2>/dev/null || echo 0)"
  now="$(date +%s)"
  if [[ "$until" =~ ^[0-9]+$ ]] && (( until > now )); then
    return 0
  fi
  rm -f "$LOCKS/autopilot-claude-limited"
  return 1
}

mark_claude_limited() {
  local reset="${1:-0}" weekly="${2:-0}" now
  now="$(date +%s)"
  if [[ "$weekly" == "1" ]]; then
    touch "$LOCKS/autopilot-weekly-limit"
    (( reset <= now )) && reset=$(( now + 7 * 24 * 3600 ))
  fi
  if [[ "$reset" =~ ^[0-9]+$ ]] && (( reset > now )); then
    echo "$reset" > "$LOCKS/autopilot-claude-limited"
  else
    echo $(( now + 3600 )) > "$LOCKS/autopilot-claude-limited"
  fi
}

choose_provider() {
  local p; p="$(desired_provider)"
  case "$p" in
    agy) echo "agy" ;;
    claude) echo "claude" ;;
    *)
      if ! claude_available && agy_available; then
        echo "agy"
      elif claude_is_limited && agy_available; then
        echo "agy"
      else
        echo "claude"
      fi
      ;;
  esac
}

build_agy_prompt() {
  local mode="$1" arg="$2" wt="$3" note="${4:-}"
  python3 - "$mode" "$arg" "$wt" "$MAIN" "$LANE" "$note" "$AGY_MODEL" "$AGY_EFFORT" <<'PYEOF'
import os, re, sys

mode, arg, wt, main_root, lane, note, model, effort = sys.argv[1:9]

def read_cmd(name):
    for root in (wt, main_root):
        p = os.path.join(root, ".claude", "commands", f"{name}.md")
        if os.path.isfile(p):
            txt = open(p, encoding="utf-8").read()
            txt = re.sub(r"^---\n.*?\n---\n+", "", txt, count=1, flags=re.S)
            return txt
    return ""

if mode == "story":
    body = read_cmd("autopilot-story").replace("$ARGUMENTS", arg)
    header = [
        f"You are running unattended via Antigravity CLI (model: {model}, effort: {effort}, autopilot lane {lane}) in worktree: {wt}.",
        f"Read CLAUDE.md and .workflow/stories/{arg}.json first.",
        "Resume cleanly from the story's current stage and existing git state/files in this worktree — do not redo completed work.",
    ]
    if note:
        header.append(f"Handoff note: {note}")
    header += [
        f"CRITICAL GATE: Do NOT end your response until `.workflow/stories/{arg}.json` has `\"status\": \"done\"` "
        f"(after `.workflow/scripts/story.sh merge` merges the PR) OR `\"status\": \"parked\"` "
        f"(after `.workflow/scripts/story.sh park \"<reason>\"`). Verify `.workflow/stories/{arg}.json` before finishing.",
        "When logging AI usage in AI_USAGE.md, note Antigravity CLI (Gemini 4 Neon High).",
        "",
        "---",
        "",
    ]
    print("\n".join(header) + body)
else:
    body = read_cmd("autopilot").replace("$ARGUMENTS", arg)
    header = (
        f"You are running unattended via Antigravity CLI (model: {model}, effort: {effort}) in {main_root}.\n"
        f"Execute ONLY the `## {arg}` section of the instructions below. Do not ask questions.\n\n---\n\n"
    )
    print(header + body)
PYEOF
}

echo "$$" > "$LOCKS/lanes/$LANE"
finish_lane() {
  rm -f "$LOCKS/lanes/$LANE"
  if [[ -z "$(ls -A "$LOCKS/lanes" 2>/dev/null)" ]]; then
    rm -f "$LOCKS/autopilot-active"
    say_lane "last lane finished: writing the morning report"
    local rlog="$LOGDIR/report-$(date +%Y%m%d).jsonl"
    if [[ "$(choose_provider)" == "agy" ]]; then
      local rprompt
      rprompt="$(build_agy_prompt report report "$MAIN" "")"
      (cd "$MAIN" && agy -p "$rprompt" --model "$AGY_MODEL" --effort "$AGY_EFFORT" \
          --dangerously-skip-permissions --disable-slash-commands \
          --output-format stream-json 2>&1 \
        | tee -a "$rlog" | python3 "$SCRIPTS/stream-view.py")
    else
      (cd "$MAIN" && claude -p "/autopilot report" --permission-mode auto --permission-prompts none \
          --max-turns 80 --output-format stream-json --verbose 2>&1 \
        | tee -a "$rlog" | python3 "$SCRIPTS/stream-view.py")
    fi
    "$MAIN/.claude/hooks/notify.sh" park "Autopilot finished. Morning report is in docs/autopilot/." || true
  fi
}
trap finish_lane EXIT

should_stop() {
  [[ -f "$MAIN/.workflow/STOP" ]] && { say_lane "STOP file found"; return 0; }
  if [[ -f "$LOCKS/autopilot-weekly-limit" ]] && ! can_fallback_to_agy; then
    say_lane "weekly usage limit reached (and Antigravity fallback disabled/unavailable)"
    return 0
  fi
  local until max count
  until="$(cfg until_epoch)"; max="$(cfg max_stories)"
  if [[ -n "$until" && "$(date +%s)" -ge "$until" ]]; then say_lane "time limit reached"; return 0; fi
  count="$(cat "$LOCKS/autopilot-count" 2>/dev/null || echo 0)"
  if [[ -n "$max" && "$max" != "0" && "$count" -ge "$max" ]]; then say_lane "story limit ($max) reached"; return 0; fi
  return 1
}

# Analyse a Claude run log: prints "ok", "ratelimit <resetEpoch> <weekly0|1> <sessionId>", or "error <subtype> <sessionId>".
analyse_claude() {
  python3 - "$1" "$FAILOVER_SECS" <<'PYEOF'
import json, sys, time
log_path = sys.argv[1]
failover_secs = int(sys.argv[2]) if len(sys.argv) > 2 else 60
reset, weekly, sid, result = None, 0, "", None
for line in open(log_path, encoding="utf-8", errors="replace"):
    try:
        e = json.loads(line)
    except Exception:
        continue
    sid = e.get("session_id") or sid
    if e.get("type") == "rate_limit_event":
        info = e.get("rate_limit_info") or {}
        if info.get("status") == "rejected":
            ra = info.get("resetsAt")
            reset = int(float(ra)) if ra else int(time.time() + 3600)
            kind = str(info.get("rateLimitType") or info.get("type") or "")
            weekly = 1 if ("seven" in kind or "week" in kind or reset - time.time() > 24 * 3600) else 0
    elif e.get("type") == "system" and e.get("subtype") == "api_retry":
        err = str(e.get("error") or "")
        status = e.get("error_status")
        delay_s = int(float(e.get("retry_delay_ms") or 0) / 1000)
        if ("rate_limit" in err or status == 429) and delay_s >= failover_secs:
            reset = int(time.time() + delay_s)
            weekly = 1 if delay_s > 24 * 3600 else 0
    elif e.get("type") == "result":
        result = e
if result is not None and not result.get("is_error"):
    print("ok")
elif reset:
    print(f"ratelimit {reset} {weekly} {sid}")
else:
    print(f"error {(result or {}).get('subtype', 'no-result')} {sid}")
PYEOF
}

# Analyse an Antigravity (`agy`) run log: prints "ok <convId>" or "error <status> <convId>".
analyse_agy() {
  python3 - "$1" <<'PYEOF'
import json, sys
cid, status = "", ""
for line in open(sys.argv[1], encoding="utf-8", errors="replace"):
    try:
        e = json.loads(line)
    except Exception:
        continue
    if e.get("conversation_id"):
        cid = e["conversation_id"]
    if e.get("event") == "result":
        res = e.get("result") or {}
        cid = res.get("conversation_id") or cid
        status = str(res.get("status") or "")
if status == "SUCCESS":
    print(f"ok {cid}")
else:
    print(f"error {status or 'no-result'} {cid}")
PYEOF
}

# Run Claude once, aborting immediately on rate-limit when Antigravity fallback is enabled.
run_claude_once() {
  local T="$1" WT="$2" LOG="$3" prompt="$4" resume_sid="${5:-}"
  local fast_fail="0"
  can_fallback_to_agy && fast_fail="1"
  python3 - "$T" "$WT" "$LOG" "$prompt" "$resume_sid" "$MAX_TURNS" "$fast_fail" "$FAILOVER_SECS" "$SCRIPTS/stream-view.py" <<'PYEOF'
import json, os, signal, subprocess, sys, time

ticket, wt, log_path, prompt, resume_sid, max_turns, fast_fail, failover_secs, viewer = sys.argv[1:10]
fast_fail = fast_fail == "1"
failover_secs = int(failover_secs or 60)

cmd = ["claude", "-p", prompt]
if resume_sid:
    cmd += ["--resume", resume_sid]
cmd += ["--permission-mode", "auto", "--permission-prompts", "none"]
if max_turns and max_turns != "0":
    cmd += ["--max-turns", str(max_turns)]
cmd += ["--output-format", "stream-json", "--verbose"]

env = os.environ.copy()
env.pop("ANTHROPIC_API_KEY", None)
env["WORKFLOW_AUTOPILOT"] = "1"
env["WORKFLOW_AUTOPILOT_STORY"] = ticket
if fast_fail:
    env.pop("CLAUDE_CODE_RETRY_WATCHDOG", None)
else:
    env["CLAUDE_CODE_RETRY_WATCHDOG"] = "1"

view_proc = subprocess.Popen([sys.executable, viewer], stdin=subprocess.PIPE)
proc = subprocess.Popen(cmd, cwd=wt, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)

aborted = False
with open(log_path, "a", encoding="utf-8") as logf:
    for line in proc.stdout:
        logf.write(line)
        logf.flush()
        if view_proc.stdin:
            try:
                view_proc.stdin.write(line.encode("utf-8", errors="replace"))
                view_proc.stdin.flush()
            except BrokenPipeError:
                pass
        if fast_fail and not aborted:
            try:
                e = json.loads(line)
            except Exception:
                continue
            hit = False
            if e.get("type") == "rate_limit_event" and (e.get("rate_limit_info") or {}).get("status") == "rejected":
                hit = True
            elif e.get("type") == "system" and e.get("subtype") == "api_retry":
                err = str(e.get("error") or "")
                st = e.get("error_status")
                delay_s = float(e.get("retry_delay_ms") or 0) / 1000.0
                if ("rate_limit" in err or st == 429) and delay_s >= failover_secs:
                    hit = True
            if hit:
                aborted = True
                try:
                    proc.terminate()
                except Exception:
                    pass
                break

if aborted:
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait()
else:
    proc.wait()

if view_proc.stdin:
    try:
        view_proc.stdin.close()
    except Exception:
        pass
view_proc.wait()
PYEOF
}

story_status() {
  python3 -c 'import json,sys
try: print(json.load(open(sys.argv[1])).get("status",""))
except Exception: print("")' "$1/.workflow/stories/$2.json"
}

run_story_agy() {
  local T="$1" WT="$2" note="${3:-}"
  local LOG prompt cid="" verdict kind st tries=0 max_tries=6
  LOG="$LOGDIR/$T-agy-$(date +%Y%m%d-%H%M%S).jsonl"
  prompt="$(build_agy_prompt story "$T" "$WT" "$note")"

  while (( tries < max_tries )); do
    tries=$((tries + 1))
    local conv_args=()
    if [[ -n "$cid" ]]; then
      conv_args=(--conversation "$cid")
      say_lane "$T: agy continue ($AGY_MODEL, effort $AGY_EFFORT, attempt $tries/$max_tries)"
    else
      say_lane "$T: agy -p ($AGY_MODEL, effort $AGY_EFFORT) (log: ${LOG#$MAIN/})"
    fi

    (cd "$WT" && WORKFLOW_AUTOPILOT_STORY="$T" agy -p "$prompt" ${conv_args[@]+"${conv_args[@]}"} \
        --model "$AGY_MODEL" --effort "$AGY_EFFORT" \
        --dangerously-skip-permissions --disable-slash-commands \
        --output-format stream-json 2>&1) \
      | tee -a "$LOG" | python3 "$SCRIPTS/stream-view.py"

    st="$(story_status "$WT" "$T")"
    if [[ "$st" == "done" || "$st" == "parked" ]]; then
      return 0
    fi

    verdict="$(analyse_agy "$LOG")"
    read -r kind _v2 _v3 <<<"$verdict"
    if [[ "$kind" == "ok" ]]; then
      cid="${_v2:-$cid}"
      say_lane "$T: agy paused with status '${st:-in_progress}'; nudging to finish merge or park"
      prompt="Autopilot gate: story $T is not finished yet (status: ${st:-in_progress}). Continue /autopilot-story $T from where you stopped. Finish ONLY when .workflow/scripts/story.sh merge has merged the PR (status: done) or you ran .workflow/scripts/story.sh park \"<reason>\"."
    else
      cid="${_v3:-$cid}"
      say_lane "$T: agy run ended with ${_v2:-error} (attempt $tries/$max_tries)"
      if (( tries < 2 )); then
        sleep 15
        prompt="The previous turn ended with an error (${_v2:-error}). Check git status and .workflow/stories/$T.json and continue /autopilot-story $T until merged or parked."
      else
        return 2
      fi
    fi
  done
  return 2
}

run_story() {
  local T="$1" WT="$2" resume_note="${3:-}"
  local prov; prov="$(choose_provider)"
  if [[ "$prov" == "agy" ]]; then
    run_story_agy "$T" "$WT" "$resume_note"
    return $?
  fi

  local LOG prompt sid="" verdict kind reset weekly tries=0
  LOG="$LOGDIR/$T-$(date +%Y%m%d-%H%M%S).jsonl"
  if [[ -n "$resume_note" ]]; then
    prompt="Continue /autopilot-story $T from where you stopped ($resume_note)."
  else
    prompt="/autopilot-story $T"
  fi

  while (( tries < 4 )); do
    tries=$((tries + 1))
    say_lane "$T: claude -p \"$prompt\" (log: ${LOG#$MAIN/})"
    run_claude_once "$T" "$WT" "$LOG" "$prompt" "$sid"
    verdict="$(analyse_claude "$LOG")"
    read -r kind reset weekly sid <<<"$verdict"
    case "$kind" in
      ok) return 0 ;;
      ratelimit)
        mark_claude_limited "$reset" "$weekly"
        if can_fallback_to_agy; then
          say_lane "$T: Claude limit hit — switching automatically to Antigravity ($AGY_MODEL, effort: $AGY_EFFORT)"
          run_story_agy "$T" "$WT" "Claude hit its usage limit mid-story. Continue from the current worktree state."
          return $?
        fi
        if [[ "$weekly" == "1" ]]; then
          return 3
        fi
        local wait=$(( reset - $(date +%s) + 60 ))
        (( wait < 60 )) && wait=60
        say_lane "$T: usage limit; sleeping $((wait / 60)) min until it resets"
        sleep "$wait"
        prompt="Continue /autopilot-story $T from where you stopped (the usage limit has reset)."
        ;;
      *)
        say_lane "$T: run ended with ${reset:-error} (see log)"
        return 2 ;;
    esac
  done
  return 2
}

# Check if this lane already owns a running story in registry.json (graceful restart / handoff).
find_owned_running_story() {
  python3 - "$LOCKS/registry.json" "$LANE" <<'PYEOF'
import json, os, sys
reg_path, lane = sys.argv[1], str(sys.argv[2])
try:
    reg = json.load(open(reg_path, encoding="utf-8")).get("stories", {})
except Exception:
    sys.exit(1)
for ticket, info in reg.items():
    if info.get("status") == "running" and str(info.get("lane") or "") == lane:
        wt = info.get("worktree") or ""
        if wt and os.path.isdir(wt):
            print(json.dumps({"ticket": ticket, "worktree": wt}))
            sys.exit(0)
sys.exit(1)
PYEOF
}

say_lane "started (provider: $(desired_provider), active: $(choose_provider), agy: $AGY_MODEL/$AGY_EFFORT, max turns: ${MAX_TURNS:-unlimited})"
while ! should_stop; do
  git -C "$MAIN" pull -q --ff-only origin main 2>/dev/null || true

  T=""; WT=""; RESUME_NOTE=""
  if OWNED="$(find_owned_running_story 2>/dev/null)"; then
    T="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["ticket"])' "$OWNED")"
    WT="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["worktree"])' "$OWNED")"
    RESUME_NOTE="Graceful lane handoff — continuing existing in-progress story on lane $LANE."
    say_lane "resuming already-running story $T in ${WT#$MAIN/}"
  else
    CLAIM="$(python3 "$SCRIPTS/wf.py" claim --lane "$LANE" 2>&1)"
    if [[ $? -ne 0 ]]; then
      READY="$(python3 "$SCRIPTS/wf.py" ready --json 2>/dev/null || echo '{}')"
      RUNNING="$(python3 -c 'import json,sys; print(len(json.loads(sys.argv[1] or "{}").get("running",[])))' "$READY")"
      if [[ "$RUNNING" == "0" ]]; then
        say_lane "nothing ready and nothing running: backlog finished or the rest is parked/blocked"
        break
      fi
      say_lane "waiting: ${CLAIM##*$'\n'}"
      sleep 120
      continue
    fi
    T="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1].splitlines()[-1])["ticket"])' "$CLAIM")"
    WT="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1].splitlines()[-1])["worktree"])' "$CLAIM")"
    count="$(cat "$LOCKS/autopilot-count" 2>/dev/null || echo 0)"; echo $((count + 1)) > "$LOCKS/autopilot-count"
  fi

  run_story "$T" "$WT" "$RESUME_NOTE"; rc=$?
  status="$(story_status "$WT" "$T")"
  if [[ "$status" == "done" ]]; then
    say_lane "$T merged"
    (cd "$MAIN" && "$SCRIPTS/story.sh" cleanup "$T") || true
  elif [[ "$status" != "parked" ]]; then
    reason="autopilot run ended without finishing (exit $rc)"
    [[ $rc -eq 3 ]] && reason="weekly usage limit reached mid-story; resume later"
    (cd "$WT" && "$SCRIPTS/story.sh" park "$reason") || true
  else
    say_lane "$T parked"
  fi
done
