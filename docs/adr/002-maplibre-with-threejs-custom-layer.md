# ADR-002: MapLibre GL JS 6 with a Three.js custom layer for 3D

**In plain English:** One map engine (MapLibre) draws the city, the street names and the thousands
of neighbouring buildings, and inside that same 3D view a small Three.js layer draws only our own
shapes: the allowed space and the designs. Because they share one camera and one depth buffer, our
building correctly hides behind a real tower in front of it.

- **Status:** Accepted · 2026-12-05 · Linear PK-32 (ratifies Stage 2 §3.1, user-confirmed)

## Decision

- MapLibre 6.21 renders: OpenFreeMap basemap (roads, labels, water), neighbour buildings as
  `fill-extrusion` from `site-buildings.geojson` with `promoteId: "id"`; in-plot buildings hidden
  via **feature-state** (height → 0), no source reload.
- A single MapLibre `CustomLayerInterface` with `renderingMode: "3d"` owns a Three `WebGLRenderer`
  on MapLibre's GL context (`autoClear = false`, `resetState()` each frame). The scene origin is
  `MercatorCoordinate.fromLngLat(plotCentroid)` scaled by `meterInMercatorCoordinateUnits()`, so
  domain meshes (metres) are used as is.
- Three draws < 50 meshes: translucent envelope, opaque design floors coloured by use, edge lines.
  Only changed meshes are rebuilt per evaluation.
- ~~Terra Draw 1.40 (MapLibre adapter 1.5) handles drawing and corner dragging with
  `ValidateNotSelfIntersecting`.~~ **Amended 2026-12-06 (PK-42, user decision):** drawing is
  built in-house on MapLibre in `src/map/draw.ts`: map clicks add corners, corners are draggable
  `Marker`s styled as survey pegs, and a transparent line layer picks the road edge. Terra Draw
  was dropped because its validation refuses a crossing edit instead of keeping it drawn red
  (spec AC4), and it closes a shape on a click of the first point instead of through our own
  Confirm (AC5). No new dependency; the editing extras it had (add a corner mid-edge, snapping)
  are a later story.
- Map code is a lazy chunk loaded after the first result; `GPUInitializationError` and
  `webglcontextlost` are caught and shown in the map panel only.

## Alternatives rejected

| Option | Why not |
|---|---|
| deck.gl 9 | The sloped envelope needs a custom mesh layer anyway; translucency/edges harder |
| Three.js only + separate 2D map | Loses basemap/labels in 3D; two views to keep in sync |
| CesiumJS / Google 3D Tiles | Billed key exposed in a public app; heavy for integrated GPUs (SC-006) |

## Consequences

- (+) One WebGL2 context, one camera: input changes never recreate the map (camera kept, US3-6).
- (−) GL state is shared: Three must not leave state dirty; covered by a Stage 7 visual check.
- (−) Requires WebGL2; older browsers get the "3D unavailable, results below" message.
