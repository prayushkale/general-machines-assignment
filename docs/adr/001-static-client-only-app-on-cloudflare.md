# ADR-001: Static, client-only app on Cloudflare Workers static assets

**In plain English:** The whole tool runs in the visitor's browser, and Cloudflare just hands out
the files: there is no server of ours that can go down or leak data. Map data from the Bangkok
city servers is downloaded once by us, checked, and shipped as files, because those servers only
answer Thai internet addresses and are slow.

- **Status:** Accepted · 2026-12-05 · Linear PK-32 · **Amended** 2026-12-06 by
  [ADR-006](006-ai-worker-for-ask-about-this-plot.md): one Worker route, `/api/ai`, runs before the
  assets; everything else below still holds. **Amended** 2026-12-07 by
  [ADR-007](007-public-referrer-locked-esri-key-for-satellite.md): one public, referrer-locked
  browser key (Esri satellite imagery) + one server-side AI secret; no other keys.
- **Context:** All maths is small and instant (Stage 2 §5). The official BMA GIS answers only from a
  Thai IP; Overpass took 37–48 s. Reviewers need a public link with no sign-in.

## Decision

- Build with Vite to `dist/`; deploy with Wrangler as **static assets only** (no Worker script):
  `assets.directory = "./dist"`, `not_found_handling = "none"` (default, real 404).
- App state lives in the URL **fragment** (`#s=…`), so no client routes are needed and shared
  scenarios never reach server logs.
- Site data (zones, buildings, roads, station buffers) is snapshotted by `scripts/snapshot/` from a
  Thai-IP laptop, committed with sha256 in `public/data/manifest.json`, and never fetched from BMA
  at runtime.
- Deploys only by a manual `workflow_dispatch` behind a GitHub Environment approval.

## Alternatives rejected

| Option | Why not |
|---|---|
| SPA fallback mode (`single-page-application`) | Returns `index.html` + 200 for a missing data file, hiding errors; we have no routes to need it |
| A Worker API proxying BMA / Overpass | BMA blocks non-Thai IPs (Cloudflare egress is not Thai); Overpass too slow for SC-007 |
| Vercel | Equal fit; Cloudflare tooling already set up; a peer project's previews needed login |

## Consequences

- (+) No backend to secure; offline-capable after load; free tier is enough.
- (−) Data is as fresh as the last snapshot (BMA buildings last updated 2019); the manifest says so.
- (−) Re-snapshotting needs a human with a Thai VPN.
