# Competitor References

> Collected 2026-12-05 (Stage 0, before Stage 1a). Sites: 3D Cityplanner, Autodesk Forma, TestFit, Finch, Deepblocks, Giraffe, plus 1–3 first-party subpages each (listed per product).
> Method: plain `curl` on every page, then the raw HTML, JSON and JS bundles were searched for media URLs. Autodesk returned `403` to curl, so its page was read once through `treg.web.extract` and then rendered in a local Chrome (chrome-devtools) to list its media. Videos were split into stills with ffmpeg (one every 3 s, or 4 evenly spaced frames for clips under 12 s). The 6 user-downloaded YouTube videos: one frame every 3 s up to 2.5 min; longer ones by scene detection plus a fill grid, capped at ~150 frames, with extra dense frames on the relevant Forma segments (details in `MEDIA_MANIFEST.md`). Their English auto-captions were read for context; short quotes below are from those captions. Every image and frame described below was viewed, either full size or on a labelled contact sheet.
> **Total treg cost: $0.00025** (1 call).
> Every product claim below is the vendor's own marketing, not verified. Tech-stack evidence is what is visible on screen or in page source; nothing is inferred beyond that.

## YouTube / Vimeo videos (user download list and status)

These are embedded through YouTube or Vimeo and could not be saved by the agent. The user downloaded the 6 YouTube videos into `docs/research/references/competitors/<slug>/video/`. Vimeo blocks direct download, so the 6 Vimeo videos were **not downloaded**. All media sources and sizes: `MEDIA_MANIFEST.md`.

| Rel. | URL | Title (from oEmbed) | Found on | Why it's relevant | Save as | Status |
|---|---|---|---|---|---|---|
| ★★★ | https://vimeo.com/1251383149 | 3D Model (2m36s) | https://deepblocks.com/ and https://deepblocks.com/dev (tutorial list) | Page text says it covers "Set the building's heights and setbacks floor by floor, and recalculate it to a target FAR": the setback-per-side flow we need. | `deepblocks/video/vimeo-3d-model.mp4` | not downloaded (Vimeo blocks direct download) |
| ★★★ | https://vimeo.com/1251330901 | Find a Site (1m14s) | same | "Click [a parcel] on the map… or draw your own boundary": the parcel-drawing input. | `deepblocks/video/vimeo-find-a-site.mp4` | not downloaded (Vimeo blocks direct download) |
| ★★★ | https://vimeo.com/1251351757 | Property and Zoning (1m07s) | same | "Base district limits, overlays and parking, with the method…": the zoning panel with sources. | `deepblocks/video/vimeo-property-and-zoning.mp4` | not downloaded (Vimeo blocks direct download) |
| ★★★ | https://www.youtube.com/watch?v=tV_HMbXjX78 | How Architects Use Giraffe for Feasibility Design | https://www.giraffe.build/architects/ (intro video, from the site's JS bundle) | Drawing on the map, live numbers, 3D context, two options compared. | `giraffe/video/yt-architects-feasibility.mp4` | downloaded + analyzed (§6) |
| ★★ | https://vimeo.com/897231313 | Deepblocks DEV Tutorial: 3D Model (6m31s) | https://deepblocks.com/ (listed as "Discover Data") | Longer, older walkthrough of the same 3D model screen. | `deepblocks/video/vimeo-dev-tutorial-3d-model-long.mp4` | not downloaded (Vimeo blocks direct download) |
| ★★ | https://www.youtube.com/watch?v=npsDrE_HjxI | Multifamily Feasibility with AI | https://www.giraffe.build/use-cases/multifamily-housing (intro video) | Site search, constraint report with per-layer results, drawn developable area. | `giraffe/video/yt-multifamily-feasibility-ai.mp4` | downloaded + analyzed (§6) |
| ★★ | https://www.youtube.com/watch?v=NMBf-wKP8oU | Site Intelligence - What's Included? | https://www.testfit.io/product/site-intelligence | TestFit's data layers, cut/fill, zoning and 3D terrain. | `testfit/video/yt-site-intelligence.mp4` | downloaded + analyzed (§3) |
| ★★★ | https://www.youtube.com/watch?v=iEBAAUiAPJ0 | Get Going with Forma \| Beginners guide - January 2024 | https://www.autodesk.com/uk/products/forma/overview ("Getting started webinar" link) | Full beginner session: site setup, context data order, **hand-drawn height/setback constraint**, massing, area metrics, compare mode. (Raised from ★★ after analysis.) | `autodesk-forma/video/yt-get-going-with-forma.mp4` | downloaded + analyzed (§2) |
| ★ | https://vimeo.com/1251393938 | Assumptions (1m24s) | deepblocks.com | Finance inputs. Out of scope for us. | `deepblocks/video/vimeo-assumptions.mp4` | not downloaded (Vimeo blocks direct download) |
| ★ | https://vimeo.com/1251429987 | PDF Report (1m28s) | deepblocks.com | Report export with AI rendering. Nice extra, not required. | `deepblocks/video/vimeo-pdf-report.mp4` | not downloaded (Vimeo blocks direct download) |
| ★ | https://www.youtube.com/watch?v=TUduZRslKlc | Hoe VanWonen gebiedsontwikkeling versnelt met de 3D Cityplanner (Dutch) | https://3dcityplanner.com/en/ | Customer case film, in Dutch. Low value. | `3dcityplanner/video/yt-vanwonen-case.mp4` | downloaded + analyzed (§1) |
| ★★ | https://www.youtube.com/watch?v=eV0Ag3xzVCs | Feasibility Fast: Industrial Site Selection | giraffe.build `/use-cases/industrial` (JS bundle) | Shows the **passing** state of Giraffe's parking line and a "Rear Edge Select" control. (Raised from ★ after analysis.) | `giraffe/video/yt-industrial.mp4` | downloaded + analyzed (§6) |

Not downloaded because of size or low relevance (direct mp4s, all on `help.autodesk.com`, embedded on the Forma overview page):
- `https://help.autodesk.com/videos/65589e00-dcc1-11ef-8ed5-336c7eb425c6/video.mp4`: "Forma Site Design overview", 581 MB. **We saved the 32 MB `.webm` of the same video instead.**
- Customer stories (★): Baker Barrios `714cb440-b3cb-11ef-8111-73d9af449c68`, Jacobs `0dc2c1f0-b3d8-11ef-8111-73d9af449c68`, Stantec `8edbd970-05a9-11f0-a80f-450b36bbc1de`, Forma Board `c43ded10-05a9-11f0-a80f-450b36bbc1de`. Each is at `https://help.autodesk.com/videos/<id>/video.mp4` (or `.webm`).

## Folder layout

| Path | Images | Videos (of which YouTube) | Frames | Size on disk |
|---|---|---|---|---|
| `competitors/3dcityplanner/` | 11 | 2 (1) | 63 | 71 MB |
| `competitors/autodesk-forma/` | 15 | 6: 5 `.webm` + 1 `.mp4` (1) | 543 | 469 MB |
| `competitors/testfit/` | 18 | 21 (1) | 317 | 156 MB |
| `competitors/finch3d/` | 1 | 7 (0) | 41 | 13 MB |
| `competitors/deepblocks/` | 6 | 10 (0) | 40 | 17 MB |
| `competitors/giraffe/` | 14 | 14 (3) | 307 | 224 MB |
| **Total** | **65** | **60 (6)** | **1,311** | **946 MB** |

Counted with `find`/`du` on 2026-12-05. Videos and `*-frames/` folders are git-ignored; `MEDIA_MANIFEST.md` lists every file with its source and how to re-create it.

Frames sit in `video/<name>-frames/<name>_<m>m<ss.s>s.jpg`, the same naming as `concept-film-frames/`. 41 Finch "cards" images turned out to be customer logos and were deleted.

Relevance key (same as REFERENCES.md): ★★★ directly shows something our tool needs · ★★ useful pattern · ★ not relevant.

---

## 1. 3D Cityplanner (StrateGis Groep, NL)

**What it is.** A browser-based 3D urban-planning tool for municipalities and developers. You draw a project area, a generator fills it with roads, plots and buildings, and you compare variants on floor area, density, parking, shadow and cost (https://3dcityplanner.com/en/features.html). It works at area scale (whole neighbourhoods), not at single-plot zoning compliance. Pages read: `/en/`, `/en/features.html`, `/en/real-estate-development-software.html`, `/en/city-planning-software-for-developers.html`, and the app shell at `/tool`.

| Rel. | File | What it shows | What to take from it |
|---|---|---|---|
| ★★★ | `img/compare-variants-poster.png` | **"Project Summary" report with 3 variants side by side** (c, b, a). Each column has 4 KPI tiles (gross floor total, housing, non-housing, Floor Space Index 0.26 / 0.88 / 0.50), a small Mapbox 3D map of the massing on a purple project area, then a table (project area, footprint, GFA above and below ground, FSI, GSI, FAR %). | The **simplest "≥2 options" layout**: equal columns, the same metrics in the same order, a thumbnail map per option. |
| ★★★ | `img/apartment-generator.png` | An L-shaped block on a blue grid, coloured by apartment type (private sale 36 % / private rent 37 % / social rent 27 %). Edge length labels on the footprint ("52.0 m"), a "Project Statistics" panel on the left, "Quick object info" (surface area 1,050 m², GFA 7,350 m², 120 units). Footer reads "© CARTO © OpenStreetMap". | Dimension labels on footprint edges. Colour by programme. Numbers that update beside the model. |
| ★★ | `img/area-generator-scenarios.png` | "Area Generator" side panel (tabs General / Timeline / Generate / Calculations). Step 1 Layout & Infrastructure ✓, Step 2 Neighbourhood Profiles (Low-Density Green / Suburban / Urban Residential / Mixed-Use Urban), a "Variant 6/25" slider, Save & Edit / Delete / Create prefab / Copy. The map shows a black site outline with an edge labelled "126 m". | A **stepped wizard in a right-hand drawer**, plus a "variant n of N" scrubber to flip through generated options. |
| ★★ | `img/shadow-analysis-comparison.png` | "Shadow Statistics" card: open area before/after, shadow area before/after, "+6,811 m² (+268 %)", two bars (8.9 % vs 27.0 %), with before/after dates. | A before/after delta card. Shadow is out of scope for us, but the card pattern works for "envelope used vs allowed". |
| ★★ | `img/programme-financial-feasibility.png` | "Land Development" cost table (price per m², amount, subtotal → total €2,708,362) floating over a faded map. | A clean numeric card style. |
| ★★ | `img/site-analysis-spatial-data.jpg` | Traffic-noise heat map (red to yellow) over 3D buildings, "Analysis Tools" panel on the left, a legend on the right. | Legend and panel layout for a heat-map overlay. |
| ★ | `img/hero-worldwide-scenarios.png`, `img/project-development-laptop-tablet.png`, `img/man-behind-screen.png`, `img/city-in-action.jpg`, `img/digital-twin.png` | Marketing composites: a glassy "Scenario comparison / Layers / Worldwide data" mock-up, laptops showing the tool, a medieval Dutch city panorama. | Mood only. |
| ★★ | `video/product-demo-loop.mp4` + 12 frames | 34 s loop of the real UI. A plot with a **red boundary** and purple sub-plots holds tan houses. The user drags a road and its length labels (e.g. "120.2 m") update. A green park sub-area is added. Then a "Building Generator" drawer swaps house typologies (thumbnails) and the houses regenerate. A left "Project Statistics" panel updates throughout. | **Edit geometry → regenerate → stats update in place**, with no reload. The same live loop the brief asks for. |

**Patterns relevant to us**
- Draw a project boundary, then subdivide and generate inside it. Generated output stays editable (https://3dcityplanner.com/en/features.html, section 2).
- Compare "several scenarios with the same assumptions" in one report (features.html, section 4; `compare-variants-poster.png`).
- Worldwide context by default: "MapTiler, OpenStreetMap and satellite imagery", "Mapbox data for roads and points of interest, together with OSM-derived building footprints, heights and types", and "connect Google Photorealistic 3D Tiles through your own account" (features.html). This is the same OSM-buildings route we'd take for Bangkok.
- Honest scope note on their own page: "Detailed acoustic, hydrological, traffic and environmental compliance calculations remain specialist work" (features.html). They don't claim legal compliance.


### `yt-vanwonen-case.mp4`, step by step (2m32s, Dutch, burned-in Dutch subtitles; 51 frames in `video/yt-vanwonen-case-frames/`)

A customer film for the developer VanWonen. About 60 % is interview and office b-roll; the app appears in short screen captures. Translations of the subtitles are ours.

| Time | Step | What happens on screen | What to take for our build |
|---|---|---|---|
| 0:00–0:57 | Problem framing | Logo, then interview and b-roll. Subtitle at 0:09: "Wat is hier mogelijk?" ("What is possible here?"). Later: it often takes "weeks or even months" to get the starting points right (0:24). `yt-vanwonen-case_0m09.0s.jpg` | The user's first question is exactly our brief: *what may I build on this plot?* Answer it on screen within seconds. |
| 1:00–1:09 | Data themes | Animated list beside the app: Beleidskader, Milieuaspecten, Infrastructuur, Natuur, Landschap, Water, Bodem (policy, environment, infrastructure, nature, landscape, water, soil). Subtitle: "more than thirty map layers". `yt-vanwonen-case_1m09.0s.jpg` | Not for us (one zone, one rule set). Confirms their scope is area-scale planning. |
| 1:15–1:21 | Area Generator | Laptop shot of the "Area Generator" drawer, "Step 1 Layout & infrastructure". Subtitle: "you simply select a location and based on data… within minutes a first spatial scenario". `yt-vanwonen-case_1m18.0s.jpg` | Stepped wizard in a side drawer (already noted from `area-generator-scenarios.png`). |
| 1:24–1:45 | Generated scenario + Site Report | Screen capture: orange generated blocks with green courtyards and trees on a **photoreal 3D mesh of the real city**. An "Analysis Tools" dialog with tabs Traffic Noise / Line of Sight / Real Estate / **Site Report (BETA, AI)**, a progress bar "Step 2/10, 20.0 %", buttons Analyze / Stop analysis / Open report. Subtitle: "the 3D Cityplanner then automatically generates parcelling, streets and possible building models". `yt-vanwonen-case_1m36.0s.jpg`, `yt-vanwonen-case_1m39.0s.jpg` | A **visible step counter** while a slow job runs. Our checks should be instant, so we should not need one. Saturated massing on muted context again. |
| 1:48–1:54 | AI area report | Pages of an "AI Gebiedsrapport" (AI area report) with sections such as zoning plans, facilities, demographics, mobility, archaeology, nitrogen, noise. `yt-vanwonen-case_1m48.0s.jpg` | Scope trap (report generation). |
| 2:00–2:30 | Wrap-up | Interview, an aerial mesh fly-over, a colourful generated plan, then contact card. `yt-vanwonen-case_2m24.0s.jpg` | None. |

**New from this video:** 3D Cityplanner can run on a photoreal mesh basemap (the page text mentions Google Photorealistic 3D Tiles via your own account). There is no plot-level rule checking on screen.

---

## 2. Autodesk Forma (Forma Site Design)

**What it is.** Autodesk's cloud tool for early-stage site design (formerly Spacemaker). It covers site setup with ordered context data, massing ("3D sketch"), "Site Automation" to generate many layouts, live "Area metrics", environmental analyses (sun, wind, noise, daylight, embodied carbon), and a Revit hand-off (https://www.autodesk.com/uk/products/forma/overview, read via treg). The overview page was the only one fetched. Its five product videos are on `help.autodesk.com` and were saved as `.webm`.

| Rel. | File | What it shows | What to take from it |
|---|---|---|---|
| ★★★ | `video/forma-features-overview-3m14.webm` + 65 frames | A May 2024 feature tour. **0:39–0:45 "Add constraints to keep your project within bounds: set up height limits, building boundaries and setbacks before designing"**: a pink translucent volume over the plot, with a blue sloped cut-plane being edited by typing a value ("-15"). Also shown: set up a site by address, "Order contextual data", a 3D terrain model, importing IFC/OBJ, sketching buildings with floors, "Use Explore to generate site studies", automatic parking, and "instant takeoffs on relevant metrics while you design" (programme-coloured towers). | **The closest picture of our "allowed envelope"**: a translucent coloured volume over the real site, with a sloped plane for a height rule. Frame `…_0m42.0s.jpg`. |
| ★★★ | `video/forma-rapid-site-optioneering-1m58.webm` + 39 frames | (2025) "Site Automation (formerly Explore)". A pink **Site Limit** ("Site_Boundary", area shown) is filled with generated block layouts. Layout and typology chips are swapped (linear, courtyard, mixed, Y-shaped). An **"Area metrics" panel** (site area 1,012,190 ft², BC 28 %, GFA 168 %, RA, **FAR 1.68 → 1.67**, efficiency factor 0.90) updates live while a block is dragged. A **3-up compare view** puts three proposals side by side with their own metrics. Wind and sun analysis overlays follow. | Live FAR/coverage readout while editing. Side-by-side option compare. A pink site-limit fill as the "where you may build" cue. |
| ★★★ | `video/forma-site-context-2m31.webm` + 51 frames | (Dec 2023) Context set-up: an **"Order data" dialog** with Buildings (Open City Model), Terrain (USGS), Roads (OpenStreetMap), Property boundaries (Regrid). A provider logo wall (USGS, Mapbox, Regrid, OpenStreetMap, CityGML, Esri, PDOK, TU Delft…). The **Forma data coverage map** (`app.autodeskforma.eu/data-provider-map`) on a Mapbox globe. A "Site limits" layer. Then "Send to Revit (Beta)". | Context comes from **OSM roads + open building datasets**, the same class of data we can get for Bangkok. A layer list with toggles. |
| ★★ | `video/forma-analysis-comparison-tutorial-6m10.webm` + 124 frames | Top-down plan of a triangular urban block with buildings coloured by land use (yellow residential, pink commercial, purple). The "Area metrics" settings and a **"Create area metric" dialog** for custom metrics. Sun-hours and daylight analyses run per proposal, then compared. | A plan (2D) view as a first-class mode beside 3D. User-defined metrics. |
| ★★ | `video/forma-overview-1m48.webm` + 36 frames | Captioned marketing tour: "set up a geo-located site", "access real-world contextual data", "model informed 3D designs in minutes", "get instant area metrics" (BYA/BTA panel with residential/commercial/office split), embodied carbon, environmental analyses. | Confirms the overall flow: site → context → massing → metrics → analysis. |
| ★★ | `img/3d-modeling.jpg` | Stepped massing with a sun-hours gradient (purple to yellow) in a grey context. | Massing look: flat grey context, coloured subject. |
| ★★ | `img/rapid-site-optioneering-poster.jpg`, `img/analysis-comparison-tutorial-poster.png` | Three-up comparison of site-automation layouts, each with an Area-metrics card. Two sun-hour heat maps side by side. | Side-by-side option compare. |
| ★★ | `img/insights-and-metrics.jpg`, `img/forma-board.jpg` | Forma Board: cards per analysis (Noise, Sun hours) for "Proposal 3", whiteboard sticky notes and arrows over site plans. | Presentation layer. Nice, not needed. |
| ★★ | `img/site-context-geolocated-project.jpg`, `img/forma-to-revit.jpg` | Terrain with contour lines and white context buildings on a coastal slope. A satellite/terrain mesh with 4 dark blocks and contours. | Terrain plus context look. |
| ★ | `img/forma-banner.jpg`, `img/what-is-forma-thumb.jpg`, `img/features-overview-video-thumb.jpg`, `img/assess-compare-performance.jpg`, `img/acc-integration.jpg`, `img/baker-barrios-thumb.jpg`, `img/jacobs-thumb.jpg`, `img/stantec-video-thumb.jpg` | Banner, people at screens, ACC "Project Admin" menu, pixelated customer-story thumbnails. | None. |

**Patterns relevant to us**
- Constraints are set **before** designing and drawn as a translucent volume you design inside (features-overview video 0:39–0:45).
- Area metrics (site area, building coverage, GFA, FAR) stay pinned on the right and recompute as you drag (rapid-site-optioneering video ~1:00).
- Context comes from ordered datasets per country, with roads from OpenStreetMap (site-context video ~0:27–1:09). The overview FAQ says "Available data sources vary from country to country" and points to `https://app.autodeskforma.com/data-provider-map` (https://www.autodesk.com/uk/products/forma/overview).
- Proposals live in a left-hand list, and compare mode puts 2–3 of them side by side (rapid-site-optioneering video, analysis tutorial).


### `yt-get-going-with-forma.mp4`, step by step (51m03s webinar, January 2024; 228 frames in `video/yt-get-going-with-forma-frames/`)

Two Autodesk customer-success managers set up the Autodesk HQ site at 115 Steuart St, San Francisco. Their stated task (slide, 3:27): "Define height & setback constraints: Max height 137 ft, a setback of 33 ft at 78 ft", then draw a proposal of 3–4 m ft² GFA, then assess sun, wind and microclimate. Frames: scene cuts plus at least one every ~23 s, then dense (every 4–5 s) on 7:40–8:30, 11:25–15:00, 18:30–19:30 and 44:00–45:40.

| Time | Step | What happens on screen | What to take for our build |
|---|---|---|---|
| 0:00–4:36 | Slides | Title, agenda, "Today's challenge" with the height and setback numbers. `yt-get-going-with-forma_3m27.0s.jpg` | The real-world rule here (a setback that starts at a given height) is a **stepped envelope**, the same shape as a Bangkok road-width rule. |
| 4:59–7:17 | New project | Project home, then a new project located by typing an address. Grey map or satellite. A square frame marks the maximum project size. `yt-get-going-with-forma_6m41.0s.jpg` | Address search to start, then confirm a map area. |
| 7:38–8:49 | Order context data | "Order data": buildings from Open City Model (also OSM and FEMA offered for the US). An "area too large" note, so the order area is cropped by dragging blue boundary handles (a rectangle, then a polygon). Import of OBJ, IFC, DXF and raster also offered. `yt-get-going-with-forma_8m03.0s.jpg`, `yt-get-going-with-forma_8m26.0s.jpg` | Context loading is an **explicit, slow, ordered step** with size limits. Our build can load a fixed area once. Keep the area small. |
| 9:12–10:44 | Add context, clear the site | The Library lists finished orders. All buildings are added, then the ones on the site are shift-deselected ("126 geometry selected") so the site is blank. `yt-get-going-with-forma_9m58.0s.jpg`, `yt-get-going-with-forma_10m21.0s.jpg` | We need the same: **remove existing buildings inside the drawn plot** from the context. |
| 11:07–11:53 | Site limits | Property boundaries are selected and set as "site limits". They turn red and the site area appears. `yt-get-going-with-forma_11m53.0s.jpg` | Plot = a filled red/pink polygon with its area. Matches our plan. |
| 12:16–14:57 | **Constraints (the envelope)** | From the Limits toolbar, a "constraint" box is drawn snapped to the site limit and raised **78 ft** (13:09–13:33). A second box is stacked on top, **59 ft** high and pulled in **33 ft** (14:04–14:49). The right panel shows the box's W, L and heights as typed numbers. Narration: "this is our… building envelope or constraint". Space bar repeats the last tool. `yt-get-going-with-forma_13m33.0s.jpg`, `yt-get-going-with-forma_14m13.0s.jpg`, `yt-get-going-with-forma_14m49.0s.jpg` | **Key finding: in Forma the user draws the envelope by hand, box by box, working out 137 − 78 = 59 ft aloud.** Nothing reads a rule. Computing the envelope from the plot, road and rules is a real step up we can show. The look (translucent pink boxes with blue edges over the plot) is the one to copy. |
| 15:20–16:52 | Programme functions | Area metrics panel: default functions residential / commercial / unspecified; a new "Office" function is added with its own colour. `yt-get-going-with-forma_16m06.0s.jpg` | Colour per use. Our "building type" input maps to this. |
| 17:15–19:56 | Massing inside the envelope | A "basic building" (footprint plus floors) is drawn snapped to the constraint. The ground floor is taller. Floors are assigned commercial or office by clicking. Area metrics show building coverage and GFA per function. `yt-get-going-with-forma_19m10.0s.jpg`, `yt-get-going-with-forma_19m33.0s.jpg` | Floors as visible slices with a taller ground floor. GFA per use updating as you go. **No pass/fail is shown**: the massing just sits inside the box. |
| 20:39–22:14 | Share, pre-made proposals | Invite dialog (link valid ~7 days). Pre-made proposals with yellow residential and blue office blocks plus trees. `yt-get-going-with-forma_21m51.0s.jpg` | A proposals list on the left = options. |
| 22:37–25:41 | Q&A | Black screen, then the Forma community page. | None. |
| 26:04–43:19 | Analyses | Proposal variants, then sun hours on façades (29:54), rapid and detailed wind with streamlines (34:53–37:34), microclimate / thermal comfort (40:38–43:19). `yt-get-going-with-forma_29m54.0s.jpg`, `yt-get-going-with-forma_35m39.0s.jpg` | Scope trap: about 17 of the 51 minutes are environmental analysis. |
| 44:28–47:09 | **Compare mode** | Up to 3 panes side by side, each a different analysis or proposal, cameras synced. The browser URL encodes the compare state (`…/visual-compare/…?compare=sun…wind…microclimate…`). `yt-get-going-with-forma_45m15.0s.jpg` | Side-by-side with a **shared camera**, and a **shareable URL that restores the comparison**. Cheap to do with one camera state in the URL. |
| 47:32–51:03 | Extensions, close | Extension gallery (Revit, Rhino, Dynamo…), then webinar slides. `yt-get-going-with-forma_48m18.0s.jpg` | None. |

**New from this video:** (1) the envelope is hand-modelled, not rule-derived; (2) no compliance check is shown anywhere in 51 minutes; (3) the app footer reads "© Mapbox © OpenStreetMap … Open City Model data from BuildZero.Org" with a Mapbox logo (`…_14m13.0s.jpg`).

---

## 3. TestFit

**What it is.** A US site-feasibility tool. "Site Solver" generates building and parking layouts on a parcel (wrap, podium, garden, tower, townhome typologies). "Site Intelligence" adds zoning, environmental data and 3D context. "Urban Planner" handles master plans (https://www.testfit.io/product/site-solver, `/product/site-intelligence`, `/product/urban-planner`, `/typologies/multi-family`). **It is the most "compliance-forward" UI of the six.**

| Rel. | File | What it shows | What to take from it |
|---|---|---|---|
| ★★★ | `video/code-regulations.mp4` + 6 frames | (Site Solver, "Code & Regulations".) A purple mid-rise in real street context with a **translucent blue sloped plane** rising from the street side. The building **steps back floor by floor** to stay under it, and as the plane changes the stepped massing regenerates. | **Exactly our road-width height rule as a visual**: a sloped "sky plane" from the street, with the massing cut by it. Frame `…_0m00.0s.jpg`. |
| ★★★ | `video/data-maps-zoning.mp4` + 4 frames | Top-down parcel with a building and parking. A dark **HUD card: Height 57'6" (green) · FAR 0.90 / 2.03 / 0.66 / 2.25 (red when over) · Imp CVG % · Bldg CVG % (red at 63.69 / 68.21)**. The values flip green/red live as the footprint is dragged. | **A live pass/fail checklist next to the model.** Green/red squares per rule, the value in the cell turns red when over. Copy this directly. |
| ★★★ | `video/site-solver-demo-aug-2025-wistia.mp4` (7m55s, 45 MB, from the Wistia embed on the home page) + 159 frames | Full product demo. **0:00–0:57** presenter intro and a "User Parametric Input → typologies" diagram, then a building configurator (unit-mix targets, parking ratio, dynamic units). **2:00–2:57** data layers on a Mapbox basemap (FEMA flood zones, wetlands, soils pop-up "Alfisols…"), a zoning layer, and a **Site panel listing the zoning district "CS-MU-V-NP: General Commercial Services Mixed Use…" with Max FAR, max building coverage, max impervious coverage, setbacks and max height, each with a "Track" toggle** that feeds the green/red HUD. **3:00–3:57** an easement drawn as a red triangle is excluded, with the Schemes / Sites / Data tree (Site A → Wrap → Garage → Building → Units…). **4:00–4:57** a Setbacks panel (Front / Side / Rear) and wings dragged while units re-pack. **6:00–6:57** "GD / Preset Solve" with typology chips and solve counts, Filters (Units 250–500, parking ratio), Sort by, and a bottom **tabulation bar** (408 units, revenue, NOI, yield on cost 4.12 %). | The full input → rules → generate → filter → compare loop. The **"Track" toggle per zoning rule** is a neat way to say "this rule is checked". |
| ★★★ | `video/gd-targeted-filtering.mp4` + 8 frames | "Generative Design" panel: typology chips (Structured / Surface / Precast / Housing / Subdivision / Modular / Hotel / Office…) with result counts in red badges. Filter rows (Height ≤ 100', EFF % ≥ 79, Parking ratio 1–3). "No results were found using the filters specified…" message. A list of solves; clicking one shows it in 3D with its tabulation. | Options as a **filterable, sortable list**. An empty state that explains why nothing fits. |
| ★★ | `video/gd-evolution-regeneration.mp4` + 4 frames | Solve card: Name "Wrap", NRSF 264,286 sf, DU/AC 88.39, Units 312, Height 73'0", Parking ratio 1.46, then **"Generate From Solve"**. | **An option card with 5–6 key numbers and one action**. |
| ★★ | `video/zoning-selection.mp4` + 4 frames | Clicking zoning polygons on a colour-coded map shows a dark tooltip: "MF-1-CO-NP: Multifamily Residence Limited Density…", "CS-H-CO-NP…", with lat/long. | Zone pick-on-map with a plain-language district name. |
| ★★ | `video/data-maps-zoning-data.mp4` + 4 frames | Left dark panel listing zoning districts. "Display non-standard controls" toggle with rows: Max FAR, min lot area, max building coverage, max impervious coverage, setbacks, max building height… each with "Track"/"Apply". | A rules list next to the map. |
| ★★ | `video/data-maps-3d-context.mp4` + 4 frames | A blue scheme dropped into a downtown of white extruded context buildings with streets and park labels. | The **white-extrusion context look**. Cheap to render and reads well. |
| ★★ | `video/site-solver.mp4`, `video/real-time-ai.mp4`, `video/multifamily-1.mp4`, `video/multifamily-3.mp4`, `video/home-hero.mp4` + frames | Massing variants regenerating on satellite or basemap: wrap ↔ podium ↔ courtyard. Units coloured teal/green/blue. Garage blocks resized by dragging. multifamily-3 shows a tabulation card (units, revenue, costs, yield on cost) updating per variant. | Live regenerate on drag. Unit-type colour coding. |
| ★★ | `video/site-constraints.mp4`, `video/site-selection.mp4`, `video/multifamily-plan.mp4`, `video/multifamily-2.mp4` + frames | Plan views: multiple sub-sites (Site A/B/C) with contours, a plan of units around courtyards with a parking deck, a townhome/plan library layout. | A 2D plan view mode. Sub-site labels. |
| ★★ | `video/urban-planner-film.mp4` (2m14s) + 45 frames, `video/urban-planner-loop.mp4` | Urban Planner: a road skeleton is drawn, then blocks fill with colour-coded courtyard buildings (orange/blue/red/purple). Blocks split by dragging lines. Then a satellite-context version. | Block-level generation. Bold flat-colour massing on a white ground looks very "client-ready". |
| ★ | `video/map-view.mp4` | Project pins and clusters on a Google-Maps-style map, with a hover card thumbnail. | A project list on a map. Not needed. |
| ★★ | `img/typology-tower.webp`, `typology-podium.webp`, `typology-wrap.webp`, `typology-garden.webp`, `typology-garden-urban.webp`, `typology-townhome.webp` | Clean isometric renders of each typology on white, with balconies, unit-colour façades and a thin orange site line. | **Reference for our option typologies** (tower vs podium vs courtyard) and their render style. |
| ★★ | `img/multifamily-plan-poster.jpg`, `img/home-hero-poster.jpg`, `img/og-product-shot.png`, `img/urban-planner-plan.webp`, `img/urban-planner-og.jpg`, `img/urban-planner-film-poster.jpg` | Unit plan (blue/green units, red courtyards, a 129-stall garage). A dark-background courtyard site. A marketing card with floating KPI chips (CAP Rate, Parking Ratio, NOI) on an isometric tower. Urban Planner massings. | KPI chips floating on the 3D model. Colour palette. |
| ★ | `img/solutions-*.webp` (3), `img/home-wistia-video-thumb.jpg`, `img/home-sanity-700x394.png`, `img/multifamily-banner.webp` | Dimmed tile backgrounds with icons, the demo thumbnail, a "TestFit 5.27" blog card, a stock photo. | None. |

**Patterns relevant to us**
- "Create a zoning profile with the built-in zoning data… **Get a pass/fail score with each scheme** to ensure compliance" (https://www.testfit.io/product/site-intelligence).
- "Access up-to-date zoning data, including permitted land uses, max FAR, max coverage, setbacks, building height" (same page).
- "Visualize your site plans with existing 3D context in seconds" (https://www.testfit.io/product/site-solver).
- "Quickly select your sites from parcel data, APN or draw from metes and bounds" (site-intelligence page). Drawing is a first-class input.
- "Sort the AI-generated design options with your defined parameters such as FAR, parking ratio, yield on cost" (site-solver page).


### `yt-site-intelligence.mp4`, step by step (1m35s, no narration, music only; 32 frames in `video/yt-site-intelligence-frames/`)

One Austin site (blue buildings, grey parking, "Site A") stays on screen while data layers switch. A red caption names each layer. A bottom tabulation bar (Site / Multifamily / Parking / Master plan / Earthwork: FAR, BLDG CVG %, IMP CVG %, DU/AC, stalls required, cut / fill / import / export / retention ponds) stays visible the whole time.

| Time | Step | What happens on screen | What to take for our build |
|---|---|---|---|
| 0:00–0:15 | Automatic cut and fill | Red (cut) and green (fill) heat over the site, a Cut/Fill legend, the Earthwork column filling in. `yt-site-intelligence_0m09.0s.jpg` | Out of scope (terrain). The **always-visible tabulation bar** is the pattern. |
| 0:18–0:39 | Environmental layers | FEMA flood zones (purple), wetlands, soils, each toggled from a left legend list with switches. `yt-site-intelligence_0m24.0s.jpg`, `yt-site-intelligence_0m30.0s.jpg` | Layer list with toggles and a colour legend. |
| 0:42–0:48 | Zoning data | Zoning districts coloured on the map. A yellow pop-up with the district's description text ("…Family Residence… district…"). `yt-site-intelligence_0m45.0s.jpg` | Plain-language zone description next to the code. |
| 0:51–1:09 | Power plants, major utilities | Red plant markers with an info card; a utilities legend (power lines, substations, telecom…). `yt-site-intelligence_0m54.0s.jpg`, `yt-site-intelligence_1m03.0s.jpg` | Out of scope. |
| 1:12–1:18 | 2D topography | Contour lines over the plan. `yt-site-intelligence_1m18.0s.jpg` | Out of scope. |
| 1:21–1:24 | 3D terrain | Tilted 3D view: the blue scheme on terrain among white extruded context buildings, river and street labels. `yt-site-intelligence_1m21.0s.jpg` | White context + saturated subject again. |
| 1:27–1:35 | End card | TestFit logo. | None. |

**New from this video:** not much for rules. It confirms that TestFit keeps a **fixed summary table at the bottom** while everything else changes.

---

## 4. Finch (finch3d.com)

**What it is.** An architect-facing generator of floor plans and buildings from a firm's "Plan Library". It has an AI agent ("Archie"), Rhino/Revit/Grasshopper plugins and BIM export (https://www.finch3d.com/product). It focuses on unit layouts inside a given massing, not on zoning envelopes. Pages read: `/`, `/product`, `docs.finch3d.com` (index and the 3D Editor news page, which had very little text).

| Rel. | File | What it shows | What to take from it |
|---|---|---|---|
| ★★★ | `video/main-loop.mp4` + 6 frames | Web app "56 Leonard St / 03": a slim tower (units in pale blue/peach) orbiting in a **monochrome greige city of extruded context buildings**. Left: four **ring-gauge KPIs**: 614,497 Gross Floor Area ft², 577,148 Gross Internal Area ft², 68.3 NIA/GFA %, 469,611 Usable Floor Area ft². Right: "Programs / Space types" list with counts. | **Visual style benchmark**: a calm monochrome context makes the subject pop. Ring gauges for area KPIs are very legible. Frame `…_0m06.0s.jpg`. |
| ★★ | `video/product-2.mp4` + 5 frames | Rhino (left) synced with the Finch web app (right): a tower massing in context, with ring gauges 4,320 m² GFA ("FAR 2.20"), 92 % NIA, 15 units, and a "Set tag" programme menu. | A GFA gauge that shows FAR as its sub-label. |
| ★★ | `video/building-anatomy.mp4` + 4 frames | A blob-shaped floor plate split into coloured apartments around a core (m² labels), then extruded into a twisting tower. | Non-rectangular footprint handling, as a visual. |
| ★★ | `video/generating-options.mp4` + 4 frames | An L-shaped floor plate fills with room layouts, then circulation graph lines. | Generation shown as a progressive reveal. |
| ★ | `video/archie-assistant.mp4` + 10 frames | Chat panel ("Archie") editing a bathroom/bedroom layout on a plan. | An AI agent on the side. Out of scope. |
| ★ | `video/product-3.mp4`, `video/hero.mp4` + frames | product-3 is main-loop inside a laptop frame. hero is stock footage (towers, offices). | None. |
| ★ | `img/plan-library.avif` | Plan Library grid (0 br, 1 br, 2 br corner B, 3 br…) with filters (programs, space types, tags). | Not needed. |

**Patterns relevant to us**
- "Generate buildable layouts aligned with real constraints from the start" and "thousands of real-time design options and instant feedback" (https://www.finch3d.com/product).
- "Embed the plans with your accessibility rules, local code and constraints" (same page). The rules sit in a library and are applied to every option.

---

## 5. Deepblocks (DEV and AIM)

**What it is.** US parcel-feasibility SaaS. **AIM** finds sites at city scale. **DEV** models one site: you drop a pin or draw a parcel, read the zoning (with ordinance citations), generate a 3D building, and the returns update live (https://deepblocks.com/dev, https://deepblocks.com/technology). **Its written product description is the most detailed of the six and maps almost 1:1 onto our brief.** Pages read: `/`, `/dev`, `/technology`.

| Rel. | File | What it shows | What to take from it |
|---|---|---|---|
| ★★★ | `video/dev-02-define-the-site.mp4` + 4 frames | "Define the site. Select, assemble or draw the parcels you want to test." On satellite, three parcels highlight blue, then a chip reads "COMBINED PARCELS 3 · 19 units allowed". | Plot input, plus an **instant "what's allowed" chip** as soon as the plot exists. |
| ★★★ | `video/dev-landing-01-select-a-site.mp4` + 4 frames | "Start with a parcel." A parcel is clicked on a light basemap and a "BY-RIGHT HEIGHT 54 ft" chip appears. | One headline rule shown at the moment of selection. |
| ★★★ | `video/dev-05-adjust-the-footprint.mp4` + 4 frames | "Shape the footprint. Test setbacks and measure the buildable footprint." Plan view of a lot with an inset blue footprint, and a "BUILDING FOOTPRINT 7,545 SF" chip. | **Setback → buildable footprint in plan view**, with its area. |
| ★★★ | `video/dev-04-set-the-program.mp4`, `video/dev-landing-02-model-in-3d.mp4` + frames | "Set the program." / "See what fits." A pale-green parcel extrudes into stepped yellow massing (setback at upper floors), then a chip "CONDO UNIT MIX 9 two-bedrooms" / "RETURN ON COST 18.47 %". | Massing grows from the plot and steps back. Condo is a first-class use. |
| ★★★ | `video/aim-07-review-zoning.mp4` + 4 frames | "Review zoning and yields. Check capacity and district rules. Open the ordinance source." Three cards: **Yields 22 (by-right max units) · Base zoning CBD (Central Business District) · Sources 4.4.13 (LDR section, permitted uses)**. | **Three-card zoning summary, with the clause number as a first-class card.** |
| ★★ | `video/dev-03-review-data.mp4` + 4 frames | "Read the site." Cards: Market $2,894 median asking rent · Property 14,205 parcel sq ft · Zoning CBD. | KPI-card row style (big number, small label). |
| ★ | `video/dev-01-activate-cities.mp4`, `video/dev-06-test-returns.mp4`, `video/dev-07-share-analysis.mp4` + frames | City-coverage list (Delray Beach ✓, Detroit processing). A sales-commission slider moving ROC 18.47 %. PDF "Property report" pages. | Finance and report. Out of scope. |
| ★★ | `img/blog-final-rendering-cover.png`, `img/blog-renderings-concept-report.png` | The DEV app with a "Property Report" PDF whose cover is an **AI photoreal rendering** of the massing on its real site (a mid-rise, a white tower). The left panel shows Define Building, setbacks and unit-mix sliders. A "mapbox" logo sits bottom-left. | Shows a real DEV UI: left control column, map centre, return analysis on the right. |
| ★★ | `img/blog-existing-units-vs-capacity.png` | AIM: Mapbox map of Delray Beach with pink pins, and an Agent chat answering "properties with fewer existing units than by-right capacity" as a table. Attribution "© Mapbox © OpenStreetMap". | Tech evidence (Mapbox). |
| ★ | `img/og-home.png`, `img/blog-market-data-custom-searches.png`, `img/blog-pro-original-software.png` | Line-art "Find the site → Model the return" with a SITE POTENTIAL card (120 DU, 8 stories, 0.68 AC, 148K SF). City scatter maps. The old "PRO" interface. | The SITE POTENTIAL card is a nice summary format. |

**Patterns relevant to us (all quoted from https://deepblocks.com/dev)**
- **Drawing a plot:** "The user traces a boundary by clicking its corners, with live perimeter and area readouts. Drawn shapes can be copied, edited corner by corner, moved or deleted."
- **Choosing the road the plot faces:** "Setbacks, with four types: primary frontage, secondary frontage, side and rear. In setback mode the map switches to a plan view with one marker per side of the property. The user assigns a setback type to each side and marks the primary frontage… Setbacks can change by floor, so a podium and tower or a stepped massing can be modeled directly. Lot coverage updates as setbacks change." **This is the cleanest answer to "pick the road it faces" on an arbitrary polygon: tag each edge.**
- **Citations:** "Figures are tied to the ordinance text they come from, and where a figure is derived rather than stated outright, a **Method** control reveals how it was determined… where a city's ordinance or data does not answer a question, the panel leaves the field empty rather than estimating it… Each city's zoning shows the date of the ordinance data."
- **Live:** "A summary bar stays on screen with six figures: FAR including parking, total units, floors, NOI, total project cost and return on cost. These figures, the 3D model and the panels below all update together as any input changes."
- **Context:** "An Existing Buildings toggle shows the surrounding buildings for context and scale… neighboring buildings appear as plain white volumes."
- **Generation:** "They choose one or more uses (condominium, multifamily rental, hotel…) and a starting floor area ratio. DEV then generates a building on the parcel." "Recalculate… resizes the whole program to a target floor area ratio while keeping parking ratios and setbacks."
- **Data QA:** "Before release, each city goes through roughly 200 checks… the zoning rules match the cited ordinance" (https://deepblocks.com/technology).

---

## 6. Giraffe (giraffe.build)

**What it is.** A map-based design and feasibility platform (Australia/US). You draw on a Mapbox map with snapping and dimensions, turn 2D shapes into 3D by adding levels, and a spreadsheet-like analytics engine (FSR/FAR, costs, proforma) stays in sync. It uses GeoJSON as its core data and runs an app marketplace (https://www.giraffe.build/architects/; the page content is in the site's JS bundle `/assets/index-eEDwZllr.js`). Pages read: `/architects/`, `/developers`, `/use-cases/multifamily-housing`, home.

| Rel. | File | What it shows | What to take from it |
|---|---|---|---|
| ★★★ | `video/ai-generative-design.mp4` + 5 frames | A site-fill apartment generator on a dashed red site polygon, with **edge dimensions** (139.6 m, 57.7 m, 3.28 m). Left "Flow Controls" (bay length, road width, **"Choose Reference Edge"**, Add Exclusion Zone / No-parking Zone). Right **"Urban Metrics"**: GBA/GFA/NSA, unit-type bars, **"Site (FSR 35.59:1)"**, a yellow warning ("clipping has been turned off… double counted"), Max Height 12.8 m, and a **red-dot line "98 out of a required 172 (57 %) parking spaces are provided"**. Footer: "© Mapbox © OpenStreetMap", "Engine Status: geometry-update". | **"Choose Reference Edge"** is our road-facing edge picker. **A plain-English failing-rule line with the numbers** ("98 of 172 required"). Frame `…_0m03.0s.jpg`. |
| ★★★ | `img/designer-hero.webp` | Isometric illustration: a tower on a podium inside a red selected footprint with **edge lengths (106.2 ft, 165.2 ft)**, a **"Max Height: 42 m" tag**, a floor-area label 17,540 ft², and multiplayer cursors ("Hannah", "John"). | Edge-length labels plus a **max-height tag pinned on the model**. |
| ★★★ | `img/designer-draw.png` | "Shape Tools" menu (Rectangle R / Polygon P / Line L / Point), a drawn polygon with **live edge dimensions (28.2 m, 41.5 m, 21.3 m, 22.0 m, 32.9 m) and area (1,224 m²)**, and a colour/fill/dash style palette. | **The drawing UX for "any plot shape"**: polygon tool with keyboard shortcut, live edge lengths and area. |
| ★★★ | `img/designer-numbers.webp` | 3D massing with dimensions, and an Analytics panel "Built Form": net building area 19,326.89, footprint, **FSR (FAR) 2.19**, site area 8,833.61, with a donut "site ratio" chart. | A compact FAR panel with a donut. |
| ★★ | `img/multifamily-genplan.webp` | A courtyard apartment block (units coloured pink/red/purple) with an edge dimension per side on satellite. Analytics: Costs, Income, Feasibility (residual land value). © Mapbox © OpenStreetMap © Maxar. | Satellite base option. Per-edge dimensions. |
| ★★ | `img/multifamily-site-checker.webp` | "Layer Report Generator (alpha)", generating a report over a parcel map with pink zoning and a red "Potential Wetlands" shape. | Site-constraint report. |
| ★★ | `img/developer-modelling.webp` | "Usages" panel (efficiency 80 %, floor-to-floor, dwelling types with size, price, mix %) beside translucent blue/pink towers in a grey city. | Typology parameter panel. |
| ★★ | `img/enterprise-hero.png` | An Analytics panel comparing "Scenario 3" vs "Scenario 2" columns (incomes, construction estimate, **Max Allowable: max sq footage, max dwellings, with and without bonus**, residual land value) beside a yellow massing. | **Two-scenario columns including a "max allowable" block.** |
| ★★ | `img/developer-proforma.png`, `img/designer-context.webp`, `img/developer-layers.png`, `img/designer-interop.png`, `img/developer-lens.png`, `img/multifamily-search.webp`, `img/multifamily-comps.webp` | Layer search for "zoning" (EPI Land Zoning, Esri MapServer sources). A Layers panel (Strategic Centre, 3D Buildings, Transport, Satellite) over a blue catchment. An export menu (CSV, GeoJSON, STL, OBJ, GLTF/GLB, DXF). A project list on a map. Regrid parcel search. A comparables search. | A layer panel. Export formats. |
| ★★ | `video/platform-modelling.mp4` (36 s) + 12 frames | Orange and purple towers placed inside a pink circular catchment, a dashed road line, then towers raised and lowered and their analytics updating. | Live massing edits in context. |
| ★★ | `video/home-drawing-generative.mp4`, `video/home-layers-overlay-spatial.mp4` + frames | A line is drawn across a street block and generates a pink/orange apartment block with units. Orange towers on a site, then green-space and flood overlays fade in. | Generate from a drawn line. Overlay toggles. |
| ★ | `video/heroreel.mp4`, `video/home-hype-*.mp4` (3), `video/navigate-site.mp4`, `video/site-analysis-ai.mp4`, `video/bg-residential.mp4` + frames | A brand reel (sun study, tower facade, chat assistant, Regrid site search). Spreadsheet "gtable". A paper/drawing export. A parcel heat map. A satellite drape. Drone stock footage. | Mostly brand. |

**Patterns relevant to us**
- "Draw right on the map… Grid snaps, direct dimension inputs, drawing layers… Giraffe turns 2D shapes into 3D buildings: just add levels" (https://www.giraffe.build/architects/, from the JS bundle).
- "Your assumptions… and your design feed Giraffe's calculation engine… Giraffe keeps the model and the assumptions in sync with the outputs" (same).
- "The core data structure is GeoJSON… Export to STL, OBJ, DXF and IFC" (same).
- "Run initial due diligence… Review setbacks, easements, hazards, and zoning conflicts" (https://www.giraffe.build/use-cases/multifamily-housing).


### `yt-architects-feasibility.mp4`, step by step (13m06s, narrated by Giraffe's CEO; 100 frames in `video/yt-architects-feasibility-frames/`)

Sydney, project "233 Harris St", a site the narrator calls 180 m long. Frames: scene cuts plus one at least every 8 s.

| Time | Step | What happens on screen | What to take for our build |
|---|---|---|---|
| 0:00–1:04 | City first | Title card, then a full 3D Sydney (grey extruded buildings, trees, labels) with a sun/shadow chart top-right. Narration: "you don't see a gray environment… and then have to import like a little cube of city… It's just there." `yt-architects-feasibility_0m24.0s.jpg` | **Open straight into real 3D context.** No import step. |
| 1:08–1:52 | Save project, GIS layers | The project is "put on the map" with a name. Zoning and parcel layers are loaded (yellow, green, pink fills). `yt-architects-feasibility_1m36.0s.jpg` | A zoning layer coloured on the map under the plot. |
| 1:52–2:24 | Fix the site boundary | "I've missed the site… I'm just going to edit the project boundary and slide it over." The boundary is dragged and extended. `yt-architects-feasibility_2m08.0s.jpg` | **Move and reshape the plot after drawing it.** |
| 2:32–3:52 | Diagramming | Trees and labels turned off. Red arrows drawn as annotations. The site is split into three ~60 m sub-sites (red fills). `yt-architects-feasibility_2m48.0s.jpg`, `yt-architects-feasibility_3m44.0s.jpg` | Polygon split (not needed). |
| 3:59–4:32 | Footprint to 3D | A rectangle is drawn, its depth and length shown, wrapped into an L, then given usage "residential": it pops up as a yellow, floor-striped block. Narration: "so much happens in the blink of an eye… all the numbers are done. The GBA, the GFA, the number of dwellings". `yt-architects-feasibility_4m16.0s.jpg`, `yt-architects-feasibility_4m32.0s.jpg` | **Instant extrude on use change, numbers updated in the same frame.** That is the speed bar for "live". |
| 4:40–5:28 | Assumptions | Efficiency set to 82 %, colour changed at usage level, all numbers and the model update. The Urban Metrics panel reads Site (FSR 0.87:1), Max Height 28.8 m, a unit-mix donut, and a **red dot: "0 out of a required 107 (0%) parking spaces are provided."** The narrator never mentions it. `yt-architects-feasibility_5m28.0s.jpg` | Per-use assumptions drive every option. A failing line that is easy to miss: **put fails at the top, not under the metrics**. |
| 5:36–9:28 | Option 1 by hand | Park inserted mid-site (trees), polygons sliced and unioned, retail, a blue commercial tower, a heart icon. "I think the giraffe is just a polygon editing tool." `yt-architects-feasibility_6m48.0s.jpg`, `yt-architects-feasibility_8m08.0s.jpg`, `yt-architects-feasibility_9m28.0s.jpg` | Options are **hand-made**, not generated. |
| 9:15–11:52 | **Option 2 by copy** | Everything is selected, copied, the default option hidden and pasted into a new layer "option 2", then reshaped: pure residential, slimmer single-loaded blocks. The sun slider is set to winter to show overshadowing, and the north blocks step down. Ground-floor retail is slid under ("stack order"). `yt-architects-feasibility_10m40.0s.jpg`, `yt-architects-feasibility_11m36.0s.jpg` | **New option = duplicate the previous one, then edit.** Simple and understandable. |
| 11:59–12:24 | **Compare** | "Use a template and group by layer": the Analytics panel shows **"default" and "option 2" as two columns** (landscape, built form: net building area, footprint, **FSR 3.02 vs 2.98**, site area 6,906; population, jobs, dwellings) with a stacked bar per option. Then a CSV-style table export. `yt-architects-feasibility_12m08.0s.jpg`, `yt-architects-feasibility_12m13.8s.jpg` | **Two options as two columns of the same metrics**, confirmed in a live product. The map shows "© Mapbox © OpenStreetMap". |

**What is missing:** no envelope, no setbacks and no zoning checks in 13 minutes; the only check is the parking line. Giraffe leaves compliance to the architect ("it doesn't do much except the boring stuff").

### `yt-multifamily-feasibility-ai.mp4`, step by step (9m52s; 119 frames in `video/yt-multifamily-feasibility-ai-frames/`)

Austin, Texas. Frames: scene cuts plus one at least every 5 s.

| Time | Step | What happens on screen | What to take for our build |
|---|---|---|---|
| 0:00–0:40 | Portfolio | A map of past deals as coloured labels, with a card grid of projects. `yt-multifamily-feasibility-ai_0m05.0s.jpg` | Not needed. |
| 0:50–1:15 | Open a deal | A multi-coloured 3D apartment block on faded satellite, with an AI chat side panel. `yt-multifamily-feasibility-ai_0m55.0s.jpg` | Out of scope. |
| 1:25–2:25 | Regrid site search | A search form (state, county, zoning, minimum acreage, max results). "Over a thousand" matches, then a parcel-value filter leaves 24, listed in a table. `yt-multifamily-feasibility-ai_1m35.0s.jpg`, `yt-multifamily-feasibility-ai_2m05.0s.jpg` | Scope trap (parcel search). |
| 2:30–4:05 | Vet a parcel | Satellite on; environmental layers (teal flood and wetland fills); a parcel attribute table. `yt-multifamily-feasibility-ai_2m55.0s.jpg`, `yt-multifamily-feasibility-ai_3m15.0s.jpg` | Not needed. |
| 4:10–4:35 | Make a project | Right-click → new project, "Save your project" dialog, Austin feasibility template applied. `yt-multifamily-feasibility-ai_4m10.0s.jpg` | Not needed. |
| 4:45–6:15 | **Draw the developable area + constraint report** | The "Layer Report Generator (alpha)" runs a "Comprehensive Report" against 100+ city layers. Meanwhile a **free polygon is drawn by clicking corners**, avoiding slope and flood; every edge shows its length and the area is shown. The report lists each layer with a **blue "Found N features" chip** or a **red "Found 0 features" chip**, and a "source citation" column (e.g. "Atlas14"). Header: "495 features found". `yt-multifamily-feasibility-ai_5m55.0s.jpg`, `yt-multifamily-feasibility-ai_6m15.0s.jpg` | **A non-rectangular plot drawn by clicking corners, with live edge lengths**, again. A per-rule result list with a coloured chip and a source column. Caution: here red means "nothing found", not "fail". Our colours must mean pass/fail only. |
| 6:20–7:00 | AI assistant | Chat estimates units ("262 units is about right"). `yt-multifamily-feasibility-ai_6m45.0s.jpg` | Scope trap. |
| 7:05–9:15 | Comps, revenue, owner | Comparables search, rent overview, revenue forecast with sliders, owner details. `yt-multifamily-feasibility-ai_7m30.0s.jpg`, `yt-multifamily-feasibility-ai_8m15.0s.jpg`, `yt-multifamily-feasibility-ai_9m10.0s.jpg` | Scope trap (finance). |
| 9:20–9:52 | Back to portfolio, end card | `yt-multifamily-feasibility-ai_9m30.0s.jpg` | None. |

### `yt-industrial.mp4`, step by step (1m11s, music only; 24 frames in `video/yt-industrial-frames/`)

| Time | Step | What happens on screen | What to take for our build |
|---|---|---|---|
| 0:00–0:09 | Region | A regional map with a layer list, then a loading dialog. `yt-industrial_0m00.0s.jpg` | None. |
| 0:12–0:18 | Parcel facts | Flood zones ("Zone AE") and parcels. Clicking a parcel opens a long attribute table (zoning code, owner, acreage…) and a right-click menu. `yt-industrial_0m12.0s.jpg`, `yt-industrial_0m15.0s.jpg` | Click-a-parcel info. Not needed. |
| 0:21–0:30 | Site + terrain | A site polygon with a **length label on every edge**, and a Terrain panel with cut/fill numbers. `yt-industrial_0m24.0s.jpg` | Edge labels again. |
| 0:33–0:45 | Pick a use and a flow | A "Flow" menu grouped by use (Residential, Commercial, Industrial, Parking, Landscape, Infrastructure, Planning). The Residential submenu lists typology generators: Apartments, **Podium Tower**, Site Fill – Apartments, Site Fill – Apartments w Garages, Site Fill – Townhomes, Subdivision variants, Wrap. Warehouses with truck courts are then placed and dragged, with dimensions. `yt-industrial_0m33.0s.jpg`, `yt-industrial_0m39.0s.jpg` | **Building type first, then a short list of typologies for that type.** Same order as our inputs, and a ready-made naming for our 2–3 options (e.g. slab, podium + tower, courtyard/site fill). |
| 0:48–1:06 | **Live metrics with a passing check** | Left: Usage "Warehouse", Flow Controls "Rear Dock – Advanced" with **"Rear Edge Select"**, truck court distance and direction. Right "Urban Metrics": GBA/GFA/NRA, **Site (FAR 0.23:1)** donut (building 24 %, hardscape 25 %, open space 51 %), Max Height 29.5 ft, and a **green dot: "523 out of a required 423 (124%) parking spaces are provided."** Values update as a warehouse is dragged. `yt-industrial_0m51.0s.jpg`, `yt-industrial_1m03.0s.jpg` | The **same sentence pattern as the failing red line** in `ai-generative-design.mp4`, now in its passing green state. A rule row = dot colour + "X of required Y (Z %)". Another **edge picker** ("Rear Edge Select"). |
| 1:09 | Analytics | Cost donuts and totals. `yt-industrial_1m09.0s.jpg` | Out of scope. |

---

## What to steal for our build

Ranked by how directly each pattern answers a requirement in the brief. Revised after the 6 YouTube videos (see "What changed" below the table).

| # | Pattern | Seen in | Brief requirement it serves |
|---|---|---|---|
| 1 | **Polygon draw tool with live edge lengths and area**, editable corner by corner (vertex drag, add and delete), and movable after drawing. | Giraffe `designer-draw.png`, multifamily video 4:45–6:15 (`…_5m55.0s.jpg`), architects video 1:52 (boundary slid into place), industrial video 0:24. Deepblocks DEV text. 3DCP demo loop. | *Any plot shape, drawn on a map.* |
| 2 | **Tag each plot edge** (front/road, side, rear) in a plan-view mode, one marker per edge. The road-facing edge drives the street setback and the height plane. | Deepblocks DEV setbacks text. Giraffe "Choose Reference Edge" and "Rear Edge Select" (`yt-industrial_0m51.0s.jpg`). TestFit Setbacks panel (Front/Side/Rear). | *The road it faces.* Also makes concave or many-sided plots tractable. |
| 3 | **Envelope as a translucent coloured volume over the real plot**, stepped or with a **sloped plane** for the road-distance height rule, **computed from the plot, road edge and rules** (not drawn by hand). The option massing sits inside it. | Forma "Add constraints…" (features video 0:42) and webinar 12:16–14:57, where the user builds it **by hand from two stacked boxes** (`yt-get-going-with-forma_14m13.0s.jpg`). TestFit `code-regulations.mp4`. Deepblocks stepped massing. | *Accurate: the envelope follows the real outline and each rule visibly changes it.* Toggle rules one at a time to show each one's effect. Auto-derivation is something even Forma's own onboarding doesn't show. |
| 4 | **Live green/red compliance HUD**: one row per rule (FAR, OSR, height, setbacks, coverage) with value vs limit and a dot or cell that turns red when breached, written as a plain sentence ("523 of a required 423 (124 %)" green / "98 of 172 required (57 %)" red). | TestFit `data-maps-zoning.mp4` HUD and "Track" toggle. Giraffe Urban Metrics line, now seen in **both states** (green `yt-industrial_0m51.0s.jpg`, red `ai-generative-design_0m03.0s.jpg`). SB's 3-state badge (REFERENCES.md). | *≥2 designs, each with a pass/fail checklist.* The long demos show no zoning pass/fail list at all (Forma none; Giraffe architects only a red parking line the narrator ignores, `yt-architects-feasibility_5m28.0s.jpg`), so this is a differentiator, and fails must be impossible to miss. |
| 5 | **2–3 options as equal columns** (same metrics, same order), each option made by **duplicating the previous one then changing it**, with a shared camera when compared in 3D. Options are named typologies per building type (slab / podium + tower / courtyard). | Giraffe architects 9:15–12:24 (copy to layer "option 2", Analytics "group by layer": FSR 3.02 vs 2.98, `yt-architects-feasibility_12m08.0s.jpg`). Giraffe "Flow" typology menu (`yt-industrial_0m39.0s.jpg`). Forma compare mode with synced cameras (`yt-get-going-with-forma_45m15.0s.jpg`). 3DCP `compare-variants-poster.png`. TestFit solve cards. | *At least two designs that fit*, compared side by side. **Moved up from #7.** |
| 6 | **Rule rows carry their source clause and a "Method" disclosure**. Leave fields empty rather than guess. Show the date of the rule data. | Deepblocks DEV text and `aim-07-review-zoning.mp4` ("Sources 4.4.13" card). Giraffe constraint report with a "source citation" column (`yt-multifamily-feasibility-ai_5m55.0s.jpg`). SB rule drawer (REFERENCES.md). | *Rules that apply* plus the *Thinking* criterion. Was #5. |
| 7 | **Pinned summary bar / KPI tiles that update with every edit** (GFA, FAR used vs allowed, floors, height, OSR). Ring gauges or donuts for "used vs allowed". | Deepblocks summary bar. TestFit bottom tabulation bar, visible through every layer change (`yt-site-intelligence_0m09.0s.jpg`). Finch ring gauges. Forma Area metrics. Giraffe FAR donut. | *Live, floor areas add up.* Was #6. |
| 8 | **White or greige extruded context buildings + OSM roads** on a muted basemap, loaded with the map (no import step), buildings **inside the plot removed**, subject in saturated colour. | Giraffe architects 0:00–1:04 ("It's just there"). Forma webinar 9:12–10:44 (site buildings deselected). TestFit 3D context. Finch main-loop. Deepblocks "plain white volumes". | *Real site* and *client-ready look*, cheaply, smooth on a laptop. |
| 9 | **Instant "what's allowed" chip at plot creation** ("By-right height 54 ft", "19 units allowed") before any design. | Deepblocks `dev-landing-01`, `dev-02`. | Makes the input → rules step feel live from the first click. |
| 10 | **Plan (2D) / 3D toggle**: setbacks are easier to read in plan, and the massing in 3D. | Deepblocks setback mode switches to plan. TestFit and Forma 2D views. Giraffe 2D/3D buttons. | Accuracy you can verify. Demo clarity. |

**What changed after the YouTube videos (2026-12-05):**
- **#5 options-as-columns moved up from #7** (old #5 and #6 move down one). Two live products build options the same way (duplicate, then edit) and compare them as columns or synced panes. It is a core brief requirement and now has the strongest evidence.
- **#3 envelope:** Forma's own onboarding draws the envelope by hand from typed numbers. Our rule-derived envelope is a clearer differentiator than we thought. The ranking is unchanged.
- **#4 HUD:** the green passing state of Giraffe's sentence line is now seen. Neither long demo shows a zoning pass/fail list, and in the Giraffe architects demo a red failing line sits unnoticed under the metrics. Ranking unchanged, importance up; fails should be shown first.
- **#1, #2, #8:** more evidence (polygon drawn by clicking corners, boundary moved after drawing, a second edge picker, removing context buildings inside the site). Rankings unchanged.
- Nothing was removed.

### What NOT to copy (scope traps)
- **Generative "thousands of solves" + filters** (TestFit GD, Forma Site Automation, Finch). Impressive, but 2–3 well-chosen, rule-driven typologies meet the brief and are easier to make correct.
- **Unit-level floor plans** (Finch, TestFit unit packing). The brief asks for massing, not apartments.
- **Finance and proforma** (Deepblocks ROC, Giraffe proforma, 3DCP land cost). Not asked for.
- **Environmental analyses** (Forma wind/noise/daylight/microclimate, 3DCP noise and shadow). About 17 of the 51 minutes of the Forma webinar are spent here. Shadow is optional at most. SB already treats it as an extra.
- **AI photoreal renderings, chat agents, multiplayer cursors, PDF reports, CAD/BIM export** (Deepblocks, Finch "Archie", Giraffe). Nice extras, and each a time sink.
- **Data-layer marketplaces and parcel search** (Giraffe Regrid site search and 100-layer report, TestFit Site Intelligence's flood/soil/utility layers, Deepblocks AIM, 3DCP's "more than thirty map layers"). We need one zone done properly, with a drawn plot.
- **Context data ordering** (Forma: order, wait, crop the area, add to project). Load one fixed area with the map instead.
- **Unity WebGL** (3D Cityplanner's app shell). A heavy download, the opposite of "smooth on a normal laptop".

### Tech-stack hints

| Product | 3D / map tech evidence | Source |
|---|---|---|
| 3D Cityplanner | App shell at `/tool` loads `TemplateData/UnityFunctions.js` and `NativeGenerator/developer-webgl-config.js`, i.e. **a Unity WebGL build**. The variant report shows the **Mapbox** logo. The apartment-generator screenshot footer reads "© CARTO © OpenStreetMap". Page text lists MapTiler, OSM, Mapbox roads/POI, OSM buildings, **Google Photorealistic 3D Tiles** (own account), 3D Tiles, IFC, glTF. The VanWonen film shows the app on a **photoreal 3D mesh** of a Dutch city (source of the mesh not readable). | https://3dcityplanner.com/tool (source), `compare-variants-poster.png`, `apartment-generator.png`, https://3dcityplanner.com/en/features.html, `yt-vanwonen-case_1m36.0s.jpg` |
| Autodesk Forma | **Mapbox** logo on the Forma data-coverage globe **and in the app itself**: footer "© Mapbox © OpenStreetMap … Open City Model data from BuildZero.Org" under the 3D view. Ordered context: Buildings = Open City Model, Terrain = USGS, Roads = **OpenStreetMap**, Property boundaries = Regrid. Provider wall includes Mapbox, Esri, CityGML. The renderer itself is not visible. | `forma-site-context-2m31.webm` frames ~0:27–1:09, `yt-get-going-with-forma_14m13.0s.jpg`, https://www.autodesk.com/uk/products/forma/overview |
| TestFit | **Mapbox** logo on the basemap and on the soils pop-up in the demo. White extruded 3D context. App internals not visible. | `site-solver-demo-aug-2025-wistia.mp4` frames ~2:00–2:40 |
| Finch | Web app at `app.finch3d.com`, synced with Rhino/Grasshopper/Revit plugins. Context source not stated. | `product-2.mp4` (browser URL bar), https://www.finch3d.com/product |
| Deepblocks | "© Mapbox © OpenStreetMap" attribution and a Mapbox logo in DEV/AIM screenshots. Google Street View button (text). Existing buildings as white volumes. | `blog-existing-units-vs-capacity.png`, `blog-final-rendering-cover.png`, https://deepblocks.com/dev |
| Giraffe | "© Mapbox © OpenStreetMap", "© Maxar" satellite, Mapbox logo, "Engine Status: geometry-update". **GeoJSON** core data model. Regrid parcels, Esri MapServer zoning layers. The live app (`app.giraffe.build/v4/…` in the URL bar) shows the Mapbox logo and "© Mapbox © OpenStreetMap" in the architects and multifamily demos, with full-city 3D buildings loaded by default in the architects demo. | `ai-generative-design.mp4`, `multifamily-genplan.webp`, `developer-proforma.png`, `yt-architects-feasibility_12m08.0s.jpg`, `yt-multifamily-feasibility-ai_5m55.0s.jpg`, https://www.giraffe.build/architects/ |

**Takeaway (unchanged by the YouTube videos, now confirmed inside the Forma and Giraffe apps, not only on marketing pages):** 5 of 6 show **Mapbox + OpenStreetMap** on screen. None of the public pages show a Cesium or Google-3D-Tiles default; 3D Cityplanner offers Google 3D Tiles only as a bring-your-own-account option. That supports a lightweight "basemap + OSM building extrusions + custom envelope mesh" stack. Stage 1b/6 still have to choose and verify the stack with Context7.

---

## Gaps (what we couldn't get, and why)

- **Autodesk Forma** returned `403` to curl on both `/uk/` and US URLs. Its text came via one treg call ($0.00025) and its media via a local Chrome render. Only the overview page was covered. No Forma help-centre pages on site limits or zoning were fetched.
- **YouTube:** the user downloaded all 6; they are analyzed above. **Vimeo:** the 6 Deepblocks videos were not downloaded (Vimeo blocks direct download; the player config did not expose progressive mp4 files). The Deepblocks rows rely on page text and the short slideshow clips only.
- **YouTube captions:** English auto-captions were fetched for 4 videos (Giraffe architects and multifamily, Forma, TestFit, the last being music only). The Dutch 3DCP caption request hit HTTP 429; the film's burned-in subtitles were read from frames instead. The Giraffe industrial video has no captions.
- **Forma "overview" mp4** is 581 MB. The same video was saved as a 32 MB `.webm`.
- **Finch docs** (`docs.finch3d.com`) carry almost no text on 3D context or site data. Finch's context-building source is unknown.
- **TestFit `_astro` images** are only served as resized variants. The largest variant was kept; originals were not found.
- **App internals** (which 3D engine Forma, TestFit, Finch and Giraffe render with) aren't visible from marketing pages. The only hard engine evidence is 3D Cityplanner's Unity WebGL shell.
- **Repo size:** `competitors/` is now 946 MB. Videos (`*.mp4|*.webm|*.mov`) and `*-frames/` folders under `docs/research/references/` are git-ignored; still images stay in git. `MEDIA_MANIFEST.md` lists how to re-create every ignored file.
