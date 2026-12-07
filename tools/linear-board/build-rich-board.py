import glob, json, os, re, datetime

root = os.path.dirname(os.path.abspath(__file__))
pub_dir = os.path.join(root, "public")
os.makedirs(pub_dir, exist_ok=True)

def batch_files():
    # batch-1.json, batch-2.json, ... in number order; a later batch wins for the same issue id
    return sorted(glob.glob(os.path.join(root, "batch-*.json")),
                  key=lambda p: int(re.search(r"batch-(\d+)\.json$", p).group(1)))

issues = []
for p in batch_files():
    with open(p, "r") as f:
        arr = json.load(f)
        issues.extend(arr)

def redact(s):
    if not s: return ""
    s = re.sub(r"siliconbricks\.co/hiring/brief/[A-Za-z0-9_-]{12,64}\.pdf", "siliconbricks.co/hiring/brief/[REDACTED].pdf", s)
    s = re.sub(r"sk-ant-[A-Za-z0-9_-]{10,}", "[REDACTED]", s)
    s = re.sub(r"AAPT[A-Za-z0-9_.-]{20,}", "[REDACTED]", s)
    s = re.sub(r"gh[po]_[A-Za-z0-9_]{20,}", "[REDACTED]", s)
    return s

def num_id(i):
    m = re.search(r"(\d+)$", str(i.get("id", "")))
    return int(m.group(1)) if m else 9999

ist = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
def fmt_dt(s):
    if not s: return ""
    try:
        dt = datetime.datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(ist)
        return dt.strftime("%d %b %H:%M IST")
    except Exception:
        return str(s)

def get_status(i):
    st = i.get("status")
    return st.get("name", "Backlog") if isinstance(st, dict) else (st or "Backlog")

def get_labels(i):
    out = []
    for l in (i.get("labels") or []):
        out.append(l.get("name") if isinstance(l, dict) else str(l))
    return out

def get_priority(i):
    p = i.get("priority")
    if isinstance(p, dict): return p.get("name", "None")
    return {0: "None", 1: "Urgent", 2: "High", 3: "Medium", 4: "Low"}.get(p, "None")

def infer_phase(i):
    n = num_id(i)
    title = i.get("title", "")
    if n <= 35 or title.startswith("Stage "):
        return "1. Research, Spec & Design (Stages 0–5)"
    if 36 <= n <= 53:
        return "2. Core MVP & Stretch Stories (PK-36 – PK-53)"
    if 54 <= n <= 73:
        return "3. Overnight Polish & AI Features (Spec 002)"
    if 74 <= n <= 98:
        return "4. Audit Fixes, Legal Rigor & Release Gate"
    return "5. Submission & Next-Wave Improvements (PK-99+)"

def norm_rel(rels):
    if not isinstance(rels, dict):
        return {"blocks": [], "blockedBy": [], "relatedTo": []}
    out = {}
    for k in ("blocks", "blockedBy", "relatedTo"):
        vals = []
        for x in (rels.get(k) or []):
            if isinstance(x, dict):
                vals.append(x.get("id") or x.get("identifier") or "")
            else:
                vals.append(str(x))
        out[k] = [v for v in vals if v]
    return out

def norm_comments(comms):
    out = []
    for c in (comms or []):
        if not isinstance(c, dict):
            continue
        author = c.get("author") or c.get("user") or "Team"
        if isinstance(author, dict):
            author = author.get("name") or author.get("displayName") or "Team"
        body = redact(c.get("body") or "")
        if not body.strip():
            continue
        out.append({
            "author": str(author),
            "createdAt": fmt_dt(c.get("createdAt")),
            "createdIso": c.get("createdAt") or "",
            "body": body,
        })
    out.sort(key=lambda x: x["createdIso"])
    return out

# Deduplicate by id
by_id = {}
for i in issues:
    if isinstance(i, dict) and i.get("id"):
        by_id[i["id"]] = i

clean = []
for i in sorted(by_id.values(), key=num_id):
    clean.append({
        "id": i.get("id", ""),
        "num": num_id(i),
        "title": redact(i.get("title", "")),
        "status": get_status(i),
        "priority": get_priority(i),
        "labels": get_labels(i),
        "phase": infer_phase(i),
        "branch": redact(i.get("gitBranchName") or ""),
        "createdAt": fmt_dt(i.get("createdAt")),
        "startedAt": fmt_dt(i.get("startedAt")),
        "completedAt": fmt_dt(i.get("completedAt")),
        "description": redact(i.get("description") or ""),
        "relations": norm_rel(i.get("relations")),
        "comments": norm_comments(i.get("comments")),
    })

trunc_left = sum(1 for c in clean if "use `get_issue` for full description" in c["description"])
total_comments = sum(len(c["comments"]) for c in clean)
print(f"Loaded {len(clean)} unique issues, {total_comments} comments, {trunc_left} truncated remaining.")

# Write updated Markdown fallback
counts = {}
for c in clean:
    counts[c["status"]] = counts.get(c["status"], 0) + 1

md = [
    "# Buildable Bangkok — Linear Project Board Snapshot (Full Details)",
    "",
    f"> Public read-only snapshot of all **{len(clean)}** Linear work items (`PK-29` → `PK-{max(c['num'] for c in clean)}`) with **{total_comments} comments** and full descriptions.",
    ">",
    "> - **Interactive Kanban & Flow Web View:** https://buildable-bangkok-board.prayushkale.workers.dev",
    "> - **Live App:** https://buildable-bangkok.prayushkale.workers.dev",
    "> - **Public Repo:** https://github.com/prayushkale/general-machines-assignment",
    "",
    "## Summary",
    "",
    "| Status | Count |",
    "| --- | ---: |",
]
for st in ["Done", "In Progress", "Todo", "Backlog", "Duplicate"]:
    if counts.get(st, 0):
        md.append(f"| **{st}** | {counts[st]} |")
md.append(f"| **Total** | **{len(clean)}** |")
md.append("")

phases = []
for c in clean:
    if c["phase"] not in phases:
        phases.append(c["phase"])

for ph in phases:
    md.append(f"## {ph}")
    md.append("")
    md.append("| ID | Status | Priority | Labels | Title | Comments | Completed |")
    md.append("| --- | --- | --- | --- | --- | ---: | --- |")
    for c in [x for x in clean if x["phase"] == ph]:
        lbs = ", ".join(c["labels"]) if c["labels"] else "—"
        t = c["title"].replace("|", "\\|")
        md.append(f"| `{c['id']}` | {c['status']} | {c['priority']} | {lbs} | {t} | {len(c['comments'])} | {c['completedAt'] or '—'} |")
    md.append("")

with open(os.path.join(root, "linear-board.md"), "w") as f:
    f.write("\n".join(md))

# Write rich Linear-like interactive HTML (with clean Markdown renderer + full comments + clickable relations)
data_json = json.dumps(clean, ensure_ascii=False).replace("</", "<\\/")

html_doc = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Buildable Bangkok — Linear Project Board (Full Read-Only View)</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
<style>
  :root {{
    --bg: #f6f4ef;
    --surface: #ffffff;
    --surface-2: #efece5;
    --ink: #171a1f;
    --muted: #5b6270;
    --line: #ddd8ce;
    --link: #1a56db;
    --done: #1f7a4c; --done-bg: #e7f4ec;
    --prog: #b4690e; --prog-bg: #fdf3e1;
    --todo: #2457a6; --todo-bg: #e9f0fb;
    --backlog: #636b78; --backlog-bg: #eeeff2;
    --dup: #7c5295; --dup-bg: #f3ecf8;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    font-family: "IBM Plex Sans", -apple-system, BlinkMacSystemFont, sans-serif;
    background: var(--bg);
    color: var(--ink);
    line-height: 1.5;
  }}
  a {{ color: var(--link); }}
  header {{
    position: sticky;
    top: 0;
    z-index: 20;
    background: rgba(246, 244, 239, 0.95);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid var(--line);
    padding: 14px 24px;
  }}
  .header-top, .toolbar {{
    max-width: 1480px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }}
  .toolbar {{ margin-top: 12px; }}
  .brand h1 {{ margin: 0; font-size: 19px; font-weight: 700; letter-spacing: -0.02em; }}
  .brand p {{ margin: 2px 0 0; font-size: 13px; color: var(--muted); }}
  .links {{ display: flex; flex-wrap: wrap; gap: 8px; }}
  .links a {{
    text-decoration: none;
    color: var(--ink);
    background: var(--surface);
    border: 1px solid var(--line);
    padding: 6px 12px;
    border-radius: 7px;
    font-size: 13px;
    font-weight: 500;
  }}
  .links a:hover {{ border-color: var(--ink); }}
  .links a.primary {{ background: var(--ink); color: #fff; border-color: var(--ink); }}
  .stats {{ display: flex; flex-wrap: wrap; gap: 8px; }}
  .stat {{
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 5px 10px;
    font-size: 12.5px;
    display: flex;
    align-items: center;
    gap: 6px;
  }}
  .stat strong {{ font-family: "IBM Plex Mono", monospace; font-size: 13px; }}
  .dot {{ width: 8px; height: 8px; border-radius: 50%; display: inline-block; }}
  .controls {{ display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }}
  .seg {{
    display: inline-flex;
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 2px;
  }}
  .seg button {{
    border: 0; background: transparent; color: var(--muted);
    font: inherit; font-size: 13px; font-weight: 500;
    padding: 6px 12px; border-radius: 6px; cursor: pointer;
  }}
  .seg button.active {{ background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,0.06); }}
  input[type="search"], select {{
    font: inherit; font-size: 13px; padding: 7px 11px;
    border-radius: 8px; border: 1px solid var(--line);
    background: var(--surface); color: var(--ink);
  }}
  input[type="search"] {{ width: 240px; }}
  main {{ max-width: 1480px; margin: 0 auto; padding: 20px 24px 56px; }}
  .kanban {{
    display: grid;
    grid-template-columns: repeat(4, minmax(260px, 1fr));
    gap: 16px; align-items: start;
  }}
  @media (max-width: 1120px) {{ .kanban {{ grid-template-columns: repeat(2, minmax(260px, 1fr)); }} }}
  @media (max-width: 640px) {{ .kanban {{ grid-template-columns: 1fr; }} }}
  .col {{
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 12px;
  }}
  .col-head {{
    display: flex; align-items: center; justify-content: space-between;
    padding: 2px 4px 10px; font-size: 13px; font-weight: 600;
  }}
  .col-count {{
    font-family: "IBM Plex Mono", monospace; font-size: 12px;
    background: var(--surface); border: 1px solid var(--line);
    padding: 1px 7px; border-radius: 99px; color: var(--muted);
  }}
  .cards {{ display: flex; flex-direction: column; gap: 9px; }}
  .card {{
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 9px;
    padding: 11px 12px;
    cursor: pointer;
    transition: border-color 0.12s, transform 0.12s;
  }}
  .card:hover {{ border-color: var(--ink); transform: translateY(-1px); }}
  .card-top {{ display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 5px; }}
  .id {{ font-family: "IBM Plex Mono", monospace; font-size: 12px; font-weight: 500; color: var(--muted); }}
  .card-title {{ font-size: 13.5px; font-weight: 600; color: var(--ink); margin: 0 0 8px; }}
  .meta {{ display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }}
  .pill {{
    font-size: 11px; font-weight: 500; padding: 2px 7px;
    border-radius: 99px; border: 1px solid var(--line);
    background: var(--bg); color: var(--muted);
  }}
  .pill.status-Done {{ background: var(--done-bg); color: var(--done); border-color: transparent; }}
  .pill.status-InProgress {{ background: var(--prog-bg); color: var(--prog); border-color: transparent; }}
  .pill.status-Todo {{ background: var(--todo-bg); color: var(--todo); border-color: transparent; }}
  .pill.status-Backlog {{ background: var(--backlog-bg); color: var(--backlog); border-color: transparent; }}
  .pill.status-Duplicate {{ background: var(--dup-bg); color: var(--dup); border-color: transparent; }}
  .time {{ font-family: "IBM Plex Mono", monospace; font-size: 11px; color: var(--muted); margin-left: auto; }}
  .phase {{
    background: var(--surface); border: 1px solid var(--line);
    border-radius: 12px; margin-bottom: 18px; overflow: hidden;
  }}
  .phase-head {{
    background: var(--surface-2); border-bottom: 1px solid var(--line);
    padding: 12px 16px; display: flex; flex-wrap: wrap;
    align-items: center; justify-content: space-between; gap: 8px;
  }}
  .phase-head h2 {{ margin: 0; font-size: 15px; font-weight: 700; }}
  .phase-grid {{
    display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 10px; padding: 14px;
  }}
  /* Linear-style detail modal */
  dialog {{
    border: 1px solid var(--line);
    border-radius: 14px;
    max-width: 980px;
    width: calc(100% - 28px);
    max-height: 88vh;
    padding: 0;
    background: var(--surface);
    color: var(--ink);
    box-shadow: 0 28px 70px rgba(0,0,0,0.24);
  }}
  dialog[open] {{ display: flex; flex-direction: column; }}
  dialog::backdrop {{ background: rgba(23, 26, 31, 0.48); backdrop-filter: blur(2px); }}
  .modal-head {{
    padding: 16px 22px;
    border-bottom: 1px solid var(--line);
    display: flex; align-items: flex-start; justify-content: space-between; gap: 14px;
  }}
  .modal-head h3 {{ margin: 4px 0 0; font-size: 18px; line-height: 1.3; }}
  .close-btn {{
    border: 1px solid var(--line); background: var(--bg); color: var(--ink);
    border-radius: 7px; padding: 5px 11px; cursor: pointer; font-size: 14px;
  }}
  .modal-layout {{
    display: grid;
    grid-template-columns: minmax(0, 1fr) 240px;
    overflow: hidden;
    flex: 1;
  }}
  @media (max-width: 780px) {{ .modal-layout {{ grid-template-columns: 1fr; overflow-y: auto; }} }}
  .modal-main {{
    padding: 18px 22px 26px;
    overflow-y: auto;
  }}
  .modal-side {{
    background: var(--bg);
    border-left: 1px solid var(--line);
    padding: 16px 18px;
    overflow-y: auto;
    font-size: 12.5px;
  }}
  @media (max-width: 780px) {{ .modal-side {{ border-left: 0; border-top: 1px solid var(--line); }} }}
  .prop {{ margin-bottom: 14px; }}
  .prop-label {{ font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); font-weight: 600; margin-bottom: 4px; }}
  .rel-btn {{
    display: inline-block; margin: 2px 4px 2px 0; padding: 2px 8px;
    border-radius: 6px; border: 1px solid var(--line); background: var(--surface);
    font-family: "IBM Plex Mono", monospace; font-size: 11.5px; cursor: pointer;
    color: var(--ink);
  }}
  .rel-btn:hover {{ border-color: var(--ink); }}
  .md {{ font-size: 14px; line-height: 1.6; overflow-wrap: anywhere; }}
  .md h1, .md h2, .md h3, .md h4 {{ margin: 16px 0 8px; line-height: 1.3; }}
  .md h2 {{ font-size: 16px; border-bottom: 1px solid var(--line); padding-bottom: 4px; }}
  .md h3 {{ font-size: 14.5px; }}
  .md p {{ margin: 8px 0; }}
  .md ul, .md ol {{ margin: 6px 0 10px; padding-left: 22px; }}
  .md li {{ margin: 3px 0; }}
  .md pre {{
    background: #171a1f; color: #f6f4ef; padding: 12px 14px;
    border-radius: 8px; overflow-x: auto; font-family: "IBM Plex Mono", monospace; font-size: 12.5px;
  }}
  .md code {{
    font-family: "IBM Plex Mono", monospace; font-size: 12.5px;
    background: var(--surface-2); padding: 1px 5px; border-radius: 4px;
  }}
  .md pre code {{ background: transparent; padding: 0; }}
  .md blockquote {{
    margin: 10px 0; padding: 8px 14px; border-left: 3px solid var(--muted);
    background: var(--bg); border-radius: 0 6px 6px 0;
  }}
  .md table {{ width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 12.5px; }}
  .md th, .md td {{ border: 1px solid var(--line); padding: 6px 8px; text-align: left; vertical-align: top; }}
  .md th {{ background: var(--surface-2); font-weight: 600; }}
  .comments-section {{ margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--line); }}
  .comments-section h4 {{ margin: 0 0 12px; font-size: 14px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }}
  .comment {{
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 12px 14px;
    margin-bottom: 10px;
  }}
  .comment-head {{
    display: flex; align-items: center; justify-content: space-between;
    font-size: 12px; color: var(--muted); margin-bottom: 6px;
  }}
  .comment-head strong {{ color: var(--ink); font-size: 12.5px; }}
</style>
</head>
<body>
<header>
  <div class="header-top">
    <div class="brand">
      <h1>Buildable Bangkok — Linear Project Board</h1>
      <p>Full public read-only view of all {len(clean)} Linear tickets (PK-29 → PK-{max(c['num'] for c in clean)}) &amp; {total_comments} comments · Click any card for full Linear details</p>
    </div>
    <div class="links">
      <a class="primary" href="https://buildable-bangkok.prayushkale.workers.dev" target="_blank" rel="noopener">Open Live App ↗</a>
      <a href="https://github.com/prayushkale/general-machines-assignment" target="_blank" rel="noopener">GitHub Repo ↗</a>
    </div>
  </div>
  <div class="toolbar">
    <div class="stats" id="stats"></div>
    <div class="controls">
      <div class="seg" role="tablist">
        <button id="btn-kanban" class="active" type="button">Kanban Board</button>
        <button id="btn-flow" type="button">Stage &amp; Wave Flow</button>
      </div>
      <select id="phaseFilter"><option value="">All phases</option></select>
      <input id="search" type="search" placeholder="Search ID, title, description, comments…" />
    </div>
  </div>
</header>
<main id="app"></main>
<dialog id="modal">
  <div class="modal-head">
    <div>
      <div id="m-id" class="id"></div>
      <h3 id="m-title"></h3>
    </div>
    <button class="close-btn" id="m-close" type="button">✕ Close</button>
  </div>
  <div class="modal-layout">
    <div class="modal-main">
      <div class="md" id="m-desc"></div>
      <div class="comments-section" id="m-comments"></div>
    </div>
    <aside class="modal-side" id="m-side"></aside>
  </div>
</dialog>
<script>
const ISSUES = {data_json};
let mode = 'kanban';
const app = document.getElementById('app');
const statsEl = document.getElementById('stats');
const searchEl = document.getElementById('search');
const phaseEl = document.getElementById('phaseFilter');
const modal = document.getElementById('modal');

const phases = [...new Set(ISSUES.map(i => i.phase))];
phases.forEach(p => {{
  const o = document.createElement('option');
  o.value = p; o.textContent = p;
  phaseEl.appendChild(o);
}});

const STATUS_META = [
  ['In Progress', '#b4690e'],
  ['Todo', '#2457a6'],
  ['Done', '#1f7a4c'],
  ['Backlog', '#636b78'],
  ['Duplicate', '#7c5295'],
];

function esc(s) {{
  return String(s ?? '').replace(/[&<>"]/g, c => ({{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}}[c]));
}}

function inlineMd(text) {{
  let s = esc(text);
  // Markdown links [label](url)
  s = s.replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  // Bare URLs (not already inside href)
  s = s.replace(/(^|[\\s(])(https?:\\/\\/[^\\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
  // Inline code
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Bold & italic
  s = s.replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\\*([^*]+)\\*/g, '$1<em>$2</em>');
  return s;
}}

function renderMd(raw) {{
  if (!raw || !raw.trim()) return '<p style="color:var(--muted)">(No description recorded.)</p>';
  const lines = raw.replace(/\\r\\n/g, '\\n').split('\\n');
  let out = [], inCode = false, codeBuf = [], inList = false, inTable = false, tableRows = [];

  const flushList = () => {{ if (inList) {{ out.push('</ul>'); inList = false; }} }};
  const flushTable = () => {{
    if (!inTable) return;
    const rows = tableRows.filter(r => !/^\\|?[\\s:-]+\\|?$/.test(r.replace(/\\|/g, '').trim()));
    if (rows.length) {{
      const cells = r => r.replace(/^\\|/, '').replace(/\\|$/, '').split('|').map(c => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(1).map(cells);
      out.push('<table><thead><tr>' + head.map(c => `<th>${{inlineMd(c)}}</th>`).join('') + '</tr></thead><tbody>' +
        body.map(r => '<tr>' + r.map(c => `<td>${{inlineMd(c)}}</td>`).join('') + '</tr>').join('') +
        '</tbody></table>');
    }}
    tableRows = []; inTable = false;
  }};

  for (const line of lines) {{
    if (line.trim().startsWith('```')) {{
      flushList(); flushTable();
      if (!inCode) {{ inCode = true; codeBuf = []; }}
      else {{ out.push('<pre><code>' + esc(codeBuf.join('\\n')) + '</code></pre>'); inCode = false; }}
      continue;
    }}
    if (inCode) {{ codeBuf.push(line); continue; }}
    if (line.trim().startsWith('|') && line.includes('|')) {{
      flushList(); inTable = true; tableRows.push(line.trim()); continue;
    }} else if (inTable) {{ flushTable(); }}

    const h = line.match(/^(#{{1,4}})\\s+(.*)$/);
    if (h) {{ flushList(); const lvl = h[1].length; out.push(`<h${{lvl}}>${{inlineMd(h[2])}}</h${{lvl}}>`); continue; }}
    if (/^---+$/.test(line.trim())) {{ flushList(); out.push('<hr style="border:0;border-top:1px solid var(--line);margin:14px 0" />'); continue; }}
    const bq = line.match(/^>\\s?(.*)$/);
    if (bq) {{ flushList(); out.push(`<blockquote>${{inlineMd(bq[1])}}</blockquote>`); continue; }}
    const li = line.match(/^\\s*[-*]\\s+(\\[[ xX]\\]\\s+)?(.*)$/);
    if (li) {{
      if (!inList) {{ out.push('<ul>'); inList = true; }}
      const chk = li[1] ? (li[1].toLowerCase().includes('x') ? '☑ ' : '☐ ') : '';
      out.push(`<li>${{chk}}${{inlineMd(li[2])}}</li>`);
      continue;
    }}
    flushList();
    if (!line.trim()) continue;
    out.push(`<p>${{inlineMd(line)}}</p>`);
  }}
  if (inCode) out.push('<pre><code>' + esc(codeBuf.join('\\n')) + '</code></pre>');
  flushList(); flushTable();
  return out.join('\\n');
}}

function statusClass(s) {{ return 'status-' + s.replace(/\\s+/g, ''); }}

function renderStats(list) {{
  const counts = {{}};
  list.forEach(i => counts[i.status] = (counts[i.status] || 0) + 1);
  statsEl.innerHTML = `<div class="stat"><span>Showing</span><strong>${{list.length}}</strong></div>` +
    STATUS_META.filter(([s]) => counts[s]).map(([s, col]) =>
      `<div class="stat"><span class="dot" style="background:${{col}}"></span><span>${{s}}</span><strong>${{counts[s]}}</strong></div>`
    ).join('');
}}

function cardHtml(i) {{
  const labels = i.labels.slice(0, 3).map(l => `<span class="pill">${{esc(l)}}</span>`).join('');
  const cmt = i.comments.length ? `<span class="pill">💬 ${{i.comments.length}}</span>` : '';
  const when = i.completedAt ? `Done ${{i.completedAt}}` : (i.createdAt ? `${{i.createdAt}}` : '');
  return `<article class="card" data-id="${{esc(i.id)}}">
    <div class="card-top">
      <span class="id">${{esc(i.id)}}</span>
      <span class="pill ${{statusClass(i.status)}}">${{esc(i.status)}}</span>
    </div>
    <p class="card-title">${{esc(i.title)}}</p>
    <div class="meta">${{labels}}${{cmt}}<span class="time">${{esc(when)}}</span></div>
  </article>`;
}}

function openModal(id) {{
  const i = ISSUES.find(x => x.id === id);
  if (!i) return;
  history.replaceState(null, '', '#' + encodeURIComponent(id));
  document.getElementById('m-id').textContent = `${{i.id}} · ${{i.phase}}`;
  document.getElementById('m-title').textContent = i.title;
  document.getElementById('m-desc').innerHTML = renderMd(i.description);

  const cmts = document.getElementById('m-comments');
  if (i.comments.length) {{
    cmts.innerHTML = `<h4>Activity &amp; Comments (${{i.comments.length}})</h4>` + i.comments.map(c => `
      <div class="comment">
        <div class="comment-head"><strong>${{esc(c.author)}}</strong><span>${{esc(c.createdAt)}}</span></div>
        <div class="md">${{renderMd(c.body)}}</div>
      </div>
    `).join('');
  }} else {{
    cmts.innerHTML = '<h4>Activity &amp; Comments (0)</h4><p style="font-size:13px;color:var(--muted)">No comments on this issue.</p>';
  }}

  const relHtml = (label, arr) => arr && arr.length
    ? `<div class="prop"><div class="prop-label">${{label}}</div><div>${{arr.map(r => `<button class="rel-btn" data-jump="${{esc(r)}}">${{esc(r)}}</button>`).join('')}}</div></div>`
    : '';

  document.getElementById('m-side').innerHTML = `
    <div class="prop"><div class="prop-label">Status</div><span class="pill ${{statusClass(i.status)}}">${{esc(i.status)}}</span></div>
    <div class="prop"><div class="prop-label">Priority</div><div>${{esc(i.priority || 'None')}}</div></div>
    <div class="prop"><div class="prop-label">Labels</div><div class="meta">${{i.labels.length ? i.labels.map(l => `<span class="pill">${{esc(l)}}</span>`).join('') : '<span style="color:var(--muted)">None</span>'}}</div></div>
    ${{i.branch ? `<div class="prop"><div class="prop-label">Branch</div><code style="font-size:11.5px;word-break:break-all">${{esc(i.branch)}}</code></div>` : ''}}
    <div class="prop"><div class="prop-label">Timeline</div>
      ${{i.createdAt ? `<div>Created: ${{esc(i.createdAt)}}</div>` : ''}}
      ${{i.startedAt ? `<div>Started: ${{esc(i.startedAt)}}</div>` : ''}}
      ${{i.completedAt ? `<div>Completed: ${{esc(i.completedAt)}}</div>` : ''}}
    </div>
    ${{relHtml('Blocked by', i.relations.blockedBy)}}
    ${{relHtml('Blocks', i.relations.blocks)}}
    ${{relHtml('Related', i.relations.relatedTo)}}
  `;
  document.getElementById('m-side').querySelectorAll('[data-jump]').forEach(btn => {{
    btn.addEventListener('click', () => openModal(btn.dataset.jump));
  }});
  if (!modal.open) modal.showModal();
  document.querySelector('.modal-main').scrollTop = 0;
}}

function filtered() {{
  const q = searchEl.value.trim().toLowerCase();
  const ph = phaseEl.value;
  return ISSUES.filter(i => {{
    if (ph && i.phase !== ph) return false;
    if (!q) return true;
    return i.id.toLowerCase().includes(q) ||
      i.title.toLowerCase().includes(q) ||
      i.status.toLowerCase().includes(q) ||
      i.labels.some(l => l.toLowerCase().includes(q)) ||
      i.description.toLowerCase().includes(q) ||
      i.comments.some(c => c.body.toLowerCase().includes(q));
  }});
}}

function render() {{
  const list = filtered();
  renderStats(list);
  if (mode === 'kanban') {{
    const cols = [
      {{ name: 'Todo / Backlog', items: list.filter(i => i.status === 'Todo' || i.status === 'Backlog') }},
      {{ name: 'In Progress', items: list.filter(i => i.status === 'In Progress') }},
      {{ name: 'Done', items: list.filter(i => i.status === 'Done').sort((a,b) => b.num - a.num) }},
      {{ name: 'Duplicate', items: list.filter(i => i.status === 'Duplicate') }},
    ].filter(c => c.items.length > 0 || c.name !== 'Duplicate');
    app.innerHTML = `<div class="kanban">${{cols.map(c => `
      <section class="col">
        <div class="col-head"><span>${{esc(c.name)}}</span><span class="col-count">${{c.items.length}}</span></div>
        <div class="cards">${{c.items.map(cardHtml).join('')}}</div>
      </section>
    `).join('')}}</div>`;
  }} else {{
    app.innerHTML = phases.map(ph => {{
      const items = list.filter(i => i.phase === ph);
      if (!items.length) return '';
      const doneCnt = items.filter(i => i.status === 'Done').length;
      return `<section class="phase">
        <div class="phase-head">
          <h2>${{esc(ph)}}</h2>
          <span class="col-count">${{doneCnt}} / ${{items.length}} Done</span>
        </div>
        <div class="phase-grid">${{items.map(cardHtml).join('')}}</div>
      </section>`;
    }}).join('');
  }}
  app.querySelectorAll('.card').forEach(el => {{
    el.addEventListener('click', () => openModal(el.dataset.id));
  }});
}}

document.getElementById('btn-kanban').onclick = () => {{
  mode = 'kanban';
  document.getElementById('btn-kanban').classList.add('active');
  document.getElementById('btn-flow').classList.remove('active');
  render();
}};
document.getElementById('btn-flow').onclick = () => {{
  mode = 'flow';
  document.getElementById('btn-flow').classList.add('active');
  document.getElementById('btn-kanban').classList.remove('active');
  render();
}};
searchEl.addEventListener('input', render);
phaseEl.addEventListener('change', render);
document.getElementById('m-close').onclick = () => {{ modal.close(); history.replaceState(null, '', location.pathname); }};
modal.addEventListener('click', e => {{ if (e.target === modal) {{ modal.close(); history.replaceState(null, '', location.pathname); }} }});
render();
if (location.hash && location.hash.length > 1) {{
  const target = decodeURIComponent(location.hash.slice(1));
  if (ISSUES.some(i => i.id === target)) openModal(target);
}}
</script>
</body>
</html>
"""

with open(os.path.join(pub_dir, "index.html"), "w") as f:
    f.write(html_doc)
print("Wrote rich public/index.html:", os.path.getsize(os.path.join(pub_dir, "index.html")) // 1024, "KB")
