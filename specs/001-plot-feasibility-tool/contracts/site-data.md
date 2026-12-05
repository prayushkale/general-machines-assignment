# Contract: Static site data (`public/data/`)

Produced by `scripts/snapshot/*` (run by a human on a Thai-IP connection, Stage 2 §3.6), committed
to git, served as static files. **The app never calls BMA, Overpass or KNS at runtime.**
Every file is checked with a Valibot schema on load; a failure means "site data unavailable"
(plain ground + notice), never a crash.

| File | Content | Properties per feature | Loaded |
|---|---|---|---|
| `manifest.json` | list of files below | `{ path, bytes, sha256, source, layer, fetchedAt, licence, featureCount }` | first |
| `zones-2556.geojson` | all of `comprehensiveplan_2556/MapServer/8`, simplified to 0.5 m | `code` (Arabic digits, e.g. `"พ.5"`), `subZone`, `far`, `osr` | after first result |
| `site-buildings.geojson` | พ.5 bbox + 500 m (Stage 2 §7.3 #1 kill line 2.5 MB gz → split) | `id` (int, used with `promoteId`), `h` (m), `hs` (`"bma"`/`"osm"`/`"estimate"`) | after first result |
| `site-roads.geojson` | road centrelines, same extent | `id`, `name?`, `nameTh?`, `lanes?`, `ls?` (`"bma"`/`"osm"`) | after first result |
| `stations-500m.geojson` | official 500 m station buffers | `name`, `type` | after first result |
| `presets.json` | preset plots | `{ id, label, plot: [lng,lat][], frontageEdge, roadWidthM, roadWidthNote, buildingType, zone }` | bundled into JS |

## Rules

- **Privacy (binding):** the building snapshot requests only `OBJECTID`, geometry, `BL_NSTOREY`,
  `BL_TYPE`, `BL_ACT_CODE` via `outFields`. Owner, tax ID, address and resident fields are never
  downloaded or committed (Stage 2 §3.6).
- Coordinates WGS84 (EPSG:4326), reprojected from EPSG:32647 by the script, 7 decimals.
- `manifest.json` sha256 values are re-checked by a CI unit test, so a hand-edited data file fails.
- A plot outside the building/road extent → `SITE_DATA_UNAVAILABLE` notice for that plot only.
- Fallback sources if the Thai-IP snapshot fails (Stage 2 kill #1): KNS.MAP zones, OSM buildings
  via Overpass at build time; `source` in the manifest says which was used.
