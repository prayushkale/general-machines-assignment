# ADR-007: One public, referrer-locked browser key for satellite imagery (amends ADR-001)

**In plain English:** The map can now switch to real satellite photos. The photos come from Esri,
which needs a key. That key sits inside the app's files, so anyone can read it; that is normal for
map keys. It is safe because Esri only accepts it from our own web addresses, it can only fetch
basemaps, and the free allowance is large. If the key is missing or stops working, the Satellite
button disappears and the app works exactly as before. Google Maps and Street View are links that
open Google in a new tab; they need no key.

- **Status:** Accepted · 2026-12-07 · Linear PK-65 · amends [ADR-001](001-static-client-only-app-on-cloudflare.md)
- **Context:** Spec 002 § S11 asks for a Map / Satellite toggle and Street View.
  [MAP_VIEWS_RESEARCH.md](../research/tech/MAP_VIEWS_RESEARCH.md) found no keyless, clearly
  licensed imagery sharp enough for a plot; Esri World Imagery is 0.5 m over Bangkok (March 2026),
  2,000,000 tiles a month free, and documented for MapLibre. Google's in-app imagery and Street
  View are ruled out (billing, and Google's terms bar showing them beside a non-Google map).

## Decision

- **Keys, after this ADR:** one **public, referrer-locked** browser key (Esri, `VITE_ESRI_KEY`,
  basemap privilege only) and one **server-side** AI secret (`ANTHROPIC_API_KEY`, ADR-006). No
  other keys. Secrets still never reach the browser.
- A public browser key is allowed only if it is (1) locked to our sites' referrers and
  `localhost`, (2) limited to read-only basemap access, (3) inside a free or capped quota, and
  (4) optional: the app degrades to today's map when it is missing or failing.
- The key is read at build time: `.env.local` locally, the `VITE_ESRI_KEY` repository secret in
  the manual deploy workflow. No key → no Satellite toggle (`src/map/satellite.ts` `esriKey`).
- Imagery is a MapLibre `raster` source/layer (`ibasemaps-api.arcgis.com/.../World_Imagery`),
  hidden until chosen (MapLibre loads no tiles for a hidden layer), drawn above the basemap and
  under the city, zone intro, plot and envelope. Attribution "Powered by Esri · Source: Esri,
  Vantor, Earthstar Geographics, and the GIS User Community" rides on the source, so MapLibre shows
  it exactly while the imagery is on.
- Three imagery tile errors in a row while the imagery is on (a tile that loads resets the count)
  switch back to the map and replace the toggle with "Satellite imagery is unavailable." They never
  count against the basemap's own failure check. "Powered by Esri" also stays on screen under the
  toggle while the imagery shows, because MapLibre's compact credit folds away on the first drag.
- CSP (`public/_headers`): `https://ibasemaps-api.arcgis.com` added to `connect-src` and `img-src`.
- Google Maps ("satellite / 3D") and Street View are **link-outs** (Google Maps URLs, new tab,
  `noopener noreferrer`): Street View stands mid-road in front of the frontage edge and faces the
  plot. Nothing from Google is drawn in our map.
- No engine change to ADR-002: one more raster layer in the same MapLibre style.

## Alternatives rejected

| Option | Why not |
|---|---|
| Esri's keyless legacy `services.arcgisonline.com` tiles | Answers without a key, but production terms without an account were not confirmed |
| MapTiler / Mapbox satellite | MapTiler free plan is for prototypes / non-commercial; Mapbox has a smaller free tier and unverified MapLibre wording, and coarser Bangkok imagery |
| Google Map Tiles / `StreetViewPanorama` in-app | Billing account, and the terms forbid Google content with or near a non-Google map |
| Sentinel-2 (keyless) | 10 m per pixel: a whole plot is a few pixels |

## Consequences

- (+) Real imagery of the plot and its neighbours, at no cost within the free tier.
- (−) The key expires after at most 1 year and must be renewed (Human Action Card
  `docs/guides/esri-api-key.md`); until then the toggle hides itself.
- (−) Anyone can copy the key; the referrer lock and quota limit what they can do with it.
