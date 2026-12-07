"""Merge an updates file over the stored issues and write the next batch-N.json.

    python3 make_batch.py updates_2026_12_07.py   # writes batch-5.json (the next free number)
    python3 make_batch.py --redact-only           # re-redact every batch-*.json in place

Every batch is redacted with the same rules the build script uses, so the
committed data never holds the private brief link or a key.
"""
import importlib.util, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def redact(s):
    if not s:
        return s
    s = re.sub(r"siliconbricks\.co/hiring/brief/[A-Za-z0-9_-]{12,64}\.pdf", "siliconbricks.co/hiring/brief/[REDACTED].pdf", s)
    s = re.sub(r"sk-ant-[A-Za-z0-9_-]{10,}", "[REDACTED]", s)
    s = re.sub(r"AAPT[A-Za-z0-9_.-]{20,}", "[REDACTED]", s)
    s = re.sub(r"gh[po]_[A-Za-z0-9_]{20,}", "[REDACTED]", s)
    return s


def redact_all(x):
    if isinstance(x, str):
        return redact(x)
    if isinstance(x, list):
        return [redact_all(v) for v in x]
    if isinstance(x, dict):
        return {k: redact_all(v) for k, v in x.items()}
    return x


def batch_paths():
    found = [f for f in os.listdir(HERE) if re.fullmatch(r"batch-\d+\.json", f)]
    return sorted((os.path.join(HERE, f) for f in found), key=lambda p: int(re.search(r"(\d+)\.json$", p).group(1)))


def write_json(path, data):
    with open(path, "w") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")


def main():
    if sys.argv[1:] == ["--redact-only"]:
        for p in batch_paths():
            write_json(p, redact_all(json.load(open(p))))
        print("redacted", len(batch_paths()), "batches")
        return

    updates_file = os.path.join(HERE, sys.argv[1])
    spec = importlib.util.spec_from_file_location("updates", updates_file)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)

    stored = {}
    for p in batch_paths():
        for issue in json.load(open(p)):
            stored[issue["id"]] = issue

    out = []
    for iid, upd in mod.UPDATES.items():
        rec = dict(stored.get(iid, {"id": iid}))
        add = upd.get("add_comments", [])
        rec.update({k: v for k, v in upd.items() if k != "add_comments"})
        have = {c.get("createdAt") for c in rec.get("comments") or []}
        rec["comments"] = list(rec.get("comments") or []) + [c for c in add if c["createdAt"] not in have]
        out.append(rec)

    n = len(batch_paths()) + 1
    path = os.path.join(HERE, f"batch-{n}.json")
    write_json(path, redact_all(out))
    print(f"wrote {os.path.basename(path)}: {len(out)} issues, {sum(len(u.get('add_comments', [])) for u in mod.UPDATES.values())} new comments")


if __name__ == "__main__":
    main()
