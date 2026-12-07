#!/usr/bin/env python3
"""Readable live view of `claude -p --output-format stream-json --verbose` and
`agy -p --output-format stream-json` for autopilot panes.

Shows assistant text, one line per tool call, rate-limit waits/failovers and the final result.
Reads stdin.
"""
import json
import sys

DIM, BOLD, CYAN, YEL, RED, GRN, RST = "\033[2m", "\033[1m", "\033[36m", "\033[33m", "\033[31m", "\033[32m", "\033[0m"


def short(v, n=110):
    s = " ".join(str(v).split())
    return s if len(s) <= n else s[: n - 1] + "…"


def tool_line(name, inp):
    inp = inp or {}
    detail = (
        inp.get("command")
        or inp.get("CommandLine")
        or inp.get("file_path")
        or inp.get("Path")
        or inp.get("TargetFile")
        or inp.get("pattern")
        or inp.get("Query")
        or inp.get("description")
        or inp.get("skill")
        or inp.get("url")
        or inp.get("Url")
        or ""
    )
    return f"{CYAN}⚙ {name}{RST} {DIM}{short(detail)}{RST}"


agy_text_buf = {}
agy_printed_tools = set()

for raw in sys.stdin:
    raw = raw.strip()
    if not raw:
        continue
    try:
        e = json.loads(raw)
    except Exception:
        print(DIM + short(raw, 200) + RST, flush=True)
        continue

    # --- Antigravity CLI (`agy -p --output-format stream-json`) events ---
    ev = e.get("event")
    if ev == "init":
        init = e.get("init") or {}
        model = init.get("model") or "agy"
        pmode = init.get("permission_mode") or ""
        print(f"{DIM}▶ agy ({model}{', ' + pmode if pmode else ''}){RST}", flush=True)
        continue
    if ev == "step_update":
        su = e.get("step_update") or {}
        st = su.get("step_type")
        idx = su.get("step_index")
        state = su.get("state")
        if st == "tool":
            if state == "ACTIVE" and idx not in agy_printed_tools:
                agy_printed_tools.add(idx)
                tinfo = su.get("tool_info") or {}
                name = su.get("tool_name") or tinfo.get("name") or "?"
                print(tool_line(name, tinfo.get("parameters")), flush=True)
        elif st == "agent_response":
            delta = su.get("text_delta") or ""
            if delta:
                agy_text_buf[idx] = agy_text_buf.get(idx, "") + delta
            if state == "DONE":
                txt = agy_text_buf.pop(idx, "").strip()
                if txt:
                    print(txt, flush=True)
        continue
    if ev == "result":
        res = e.get("result") or {}
        status = res.get("status") or "UNKNOWN"
        ok = status == "SUCCESS"
        color = GRN if ok else RED
        turns = res.get("num_turns")
        dur = res.get("duration_seconds")
        dur_txt = (" · %.1fs" % dur) if isinstance(dur, (int, float)) else ""
        print(f"{color}{BOLD}■ result: {status} · turns {turns}{dur_txt}{RST}", flush=True)
        continue

    # --- Claude Code (`claude -p --output-format stream-json --verbose`) events ---
    t = e.get("type")
    if t == "assistant":
        for b in (e.get("message") or {}).get("content") or []:
            if b.get("type") == "text" and b.get("text", "").strip():
                print(b["text"].strip(), flush=True)
            elif b.get("type") == "tool_use":
                print(tool_line(b.get("name", "?"), b.get("input")), flush=True)
    elif t == "system" and e.get("subtype") == "api_retry":
        print(
            f"{YEL}⏳ API retry {e.get('attempt')} in {int(e.get('retry_delay_ms', 0)) // 1000}s "
            f"({e.get('error', '')}){RST}",
            flush=True,
        )
    elif t == "rate_limit_event":
        info = e.get("rate_limit_info") or {}
        if info.get("status") in ("rejected", "allowed_warning"):
            print(f"{YEL}⚠ usage limit {info.get('status')} (resets at {info.get('resetsAt')}){RST}", flush=True)
    elif t == "result":
        ok = not e.get("is_error")
        color = GRN if ok else RED
        cost = e.get("total_cost_usd")
        cost_txt = (" · $%.2f" % cost) if isinstance(cost, (int, float)) else ""
        print(
            f"{color}{BOLD}■ result: {e.get('subtype')} · turns {e.get('num_turns')}{cost_txt}{RST}",
            flush=True,
        )
