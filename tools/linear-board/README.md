# Public Linear board

The read-only board at https://buildable-bangkok-board.prayushkale.workers.dev is a static Cloudflare Worker (assets only). It also serves the three raw first-session transcripts at `/transcripts/session-1` to `session-3`, which the submission links to.

| File | What it is |
| --- | --- |
| `batch-*.json` | Linear issues with comments, in Linear's export shape. A later batch wins for the same issue. Redacted before commit. |
| `updates_*.py` | Changes picked up from Linear for one sync, merged over the stored issues. |
| `make_batch.py` | Turns an updates file into the next `batch-N.json`. `--redact-only` re-redacts every batch. |
| `build-rich-board.py` | Builds `public/index.html` (and `linear-board.md`) from all batches. |
| `public/` | Everything the Worker serves. The transcripts are committed as-is; don't rebuild them. |
| `wrangler.jsonc` | The `buildable-bangkok-board` Worker: assets from `./public`, no code. |

## Sync the board

1. List the issues changed since the last batch: Linear `list_issues` with `updatedAt` after the newest comment in the last batch.
2. Write their new status, dates, relations and comments (and full records for new issues) into a new `updates_<date>.py`.
3. `python3 make_batch.py updates_<date>.py`, then `python3 build-rich-board.py`.
4. Open `public/index.html` and check the counts in the header.

## Deploy (a person runs this)

The stage gate blocks agents from deploying. From the repo root:

```bash
pnpm exec wrangler deploy --config tools/linear-board/wrangler.jsonc
```

A deploy replaces every file the Worker serves, so always deploy the whole `public/` folder, transcripts included.
