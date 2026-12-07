# ADR-001: Static, client-only app on Cloudflare Workers static assets

**In plain English:** The whole tool runs in the visitor's browser, and Cloudflare just hands out
the files: there is no server of ours that can go down or leak data. Map data from the Bangkok
city servers is downloaded once by us, checked, and shipped as files, because those servers only
answer Thai internet addresses and are slow.

- **Status:** Accepted · 2026-12-05 · Linear PK-32 · **Amended** 2026-12-06 by
  [ADR-006](006-ai-worker-for-ask-about-this-plot.md): one Worker route, `/api/ai`, runs before the
  assets; everything else below still holds. **Amended** 2026-12-07 by
  [ADR-007](007-public-referrer-locked-esri-key-for-satellite.md): one public, referrer-locked
  browser key (Esri satellite imagery) + one server-side AI secret; no other keys. **Amended**
  2026-12-07 by PK-105 (see "Amendment: Google Maps Embed preview" below): a second public,
  referrer-locked browser key (Google Maps Embed API) and one CSP `frame-src`.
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

## Amendment: Google Maps Embed preview (PK-105, 2026-12-07)

**In plain English:** With an optional Google key, the Google Maps and Street View buttons open a
small floating card that shows Google's own satellite map or Street View in a frame, so you don't
have to leave the app. Without the key they still open Google Maps in a new tab, as before.

- **What changes:** an optional `VITE_GOOGLE_MAPS_KEY` (read in `src/map/googleLinks.ts`) lets
  `MapPreviewCard` (`src/ui/MapLinks.tsx`) frame `https://www.google.com/maps/embed/v1/view` and
  `/v1/streetview`. The CSP in `public/_headers` gains `frame-src https://www.google.com` and
  nothing else. Google's content stays inside its own frame, beside our map, never drawn into it.
- **Why a key in the browser is acceptable:** like the Esri key (ADR-007), an Embed key is public
  by design (it is in the iframe URL). It is locked by HTTP referrer to our domains and by API
  restriction to the Maps Embed API only. Google lists Maps Embed usage as "available at no charge"
  with no per-second or per-day limits (developers.google.com/maps/documentation/embed/usage-and-billing),
  though the key's Google Cloud project must have billing enabled.
- **Without the key:** no card and no iframe, only the PK-65 new-tab links (keyless Google Maps
  URLs). The pop-out link inside the card is also keyless.
- **Still true:** no server of ours, no secrets in the bundle, `frame-ancestors 'none'` (nobody can
  frame this app). Human Action Card: `docs/guides/google-maps-embed-key.md`.

