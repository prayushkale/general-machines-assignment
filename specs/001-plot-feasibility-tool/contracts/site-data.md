# Contract: Static site data (`public/data/`)

Produced by `scripts/snapshot/*` (run by a human on a Thai-IP connection, Stage 2 §3.6), committed
to git, served as static files. **The app never calls BMA, Overpass or KNS at runtime.**
Every file is checked with a Valibot schema on load; a failure means "site data unavailable"
(plain ground + notice), never a crash.

| File | Content | Properties per feature | Loaded |
|---|---|---|---|
| `manifest.json` | list of files below | `{ path, bytes, sha256, source, layer, fetchedAt, licence, featureCount }` | first |
| `zones-2556.geojson` | all of `comprehensiveplan_2556/MapServer/8`, simplified to 0.5 m | `code` (Arabic digits, e.g. `"พ.5"`), `subZone`, `far`, `osr` | after first result |
| `site-buildings.geojson` | the three presets' box + 600 m (default); `pnpm snapshot -- --extent pa5` gives the พ.5 bbox + 500 m (Story 13). Kill line 2.5 MB gz → split. Carries a GeoJSON `bbox` (the extent) | `id` (int 1…N, used with `promoteId`), `h` (m, 0 < h ≤ 1,000), `hs` (`"bma"`/`"osm"`/`"estimate"`) | after first result |
| `site-roads.geojson` | OSM road centrelines, same extent and `bbox` | `id`, `name?` (English), `nameTh?`, `lanes?`, `ls?` (`"osm"`; `"bma"` reserved, BMA `RC_LANE` not merged) | after first result |
| `stations-500m.geojson` | official 500 m station buffers | `name`, `type` | after first result |
| `presets.json` | preset plots | `{ id, label, plot: [lng,lat][], frontageEdge, roadWidthM, roadWidthNote, buildingType, zone }` | bundled into JS |

## Rules

- **Privacy (binding):** the building snapshot requests only `OBJECTID` (page order), geometry and
  `BL_NSTOREY` via `outFields`. Owner, tax ID, address and resident fields are never downloaded
  or committed (Stage 2 §3.6). Output properties are built fresh (never copied from the server),
  and a unit test fails if a committed feature has any other property.
- Coordinates WGS84 (EPSG:4326), reprojected by the server (`outSR=4326`), 7 decimals; the schema
  rejects positions outside ±180 / ±90 and non-finite numbers.
- `manifest.json` sha256 values are re-checked by a CI unit test, so a hand-edited data file fails.
- The app's extent is the overlap of the building and road `bbox`es. A plot whose corners do not
  have 500 m of data around them → `SITE_OUT_OF_EXTENT` ("The surrounding city data does not
  reach this plot…") for that plot only. Any load failure (missing file, bad JSON, schema failure,
  offline, or slower than 30 s) → `SITE_DATA_UNAVAILABLE` ("could not load").
- Fallback if the Thai-IP snapshot fails (Stage 2 kill #1): buildings only, from OSM via Overpass.
  The manifest `source` says `"bma+osm"` only when BMA footprints were really used, else `"osm"`,
  and the script prints a warning. Zones and stations have no fallback (no KNS.MAP): without a
  Thai IP the script stops.
- The script refuses to write a bad snapshot: an ArcGIS error, an answer without `features`, a
  repeated page, more than 500 pages, an Overpass `remark` (timeout or memory limit), or an empty
  layer all stop the run. Redirects are never followed.
