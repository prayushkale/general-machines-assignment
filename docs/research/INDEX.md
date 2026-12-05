# Research Index

> Central registry of all verified research, visual references, and generated asset provenance. Every spec, ADR, design token, and implementation rule must link back to a file listed here.

| Area | File | Summary | Source Type | Verified Date |
| --- | --- | --- | --- | --- |
| Codebase *(brownfield only)* | `docs/research/CODEBASE_MAP.md` | Existing architecture, stack, tests, and conventions | Local Repo | _pending_ |
| Domain | `docs/research/domain/sources/00-assignment-overview.md` | Pre-start assignment overview from the General Machines hiring MCP server (rules, 48h clock, submission) | Primary (hiring MCP `get_assignment`) | 2026-12-05 |
| Domain | `docs/research/domain/sources/01-assignment-brief.md` | **Full assignment brief (primary spec)**: Bangkok plot massing/zoning tool, 3D, any plot shape, real site, live updates; 7-part submission doc | Primary (hiring MCP `start_assignment`) | 2026-12-05 |
| Domain | `docs/research/domain/sources/02-siliconbricks-pages.md` | Silicon Bricks page text: llms.txt, plot-feasibility blog, Concept & BIM pages (their tool = our problem) | Primary (company site) | 2026-12-05 |
| Domain | `docs/research/domain/sources/03-bkk-comprehensive-plan-2556.md` | **Bangkok Comprehensive Plan 2556** (Royal Gazette): FAR/OSR for all ย./พ. zones, condo/hotel/retail road-width conditions, 500 m station rule, FAR bonus ≤ +20 %; verbatim Thai | Primary law (gazette PDF, local copy in `sources/pdf/`) | 2026-12-05 |
| Domain | `docs/research/domain/sources/04-mr33-high-rise.md` | **MR 33**: ≥ 23 m / ≥ 10,000 m² thresholds, road ≥ 10/18 m + 12 m frontage, 6 m setback (incl. basement), FAR ≤ 10:1, open space 30 %/10 % of land | Primary law (ASA consolidated) | 2026-12-05 |
| Domain | `docs/research/domain/sources/05-mr55-general-building.md` | **MR 55**: national twin of BMA rules: road setbacks, 2:1 height plane, two-road/corner rules | Primary law (ASA consolidated) | 2026-12-05 |
| Domain | `docs/research/domain/sources/06-bma-building-control-ordinance-2544.md` | **Bangkok Building Control Ordinance 2544**: height plane ข้อ 49, setbacks ข้อ 50, open space ข้อ 52, parking ข้อ 84, definitions (เขตทาง, GFA) | Primary law (ASA) | 2026-12-05 |
| Domain | `docs/research/domain/sources/07-building-control-act-2522-s9-s10.md` | Building Control Act ss. 9–10: MR vs local ordinance precedence → our "strictest wins" policy | Primary law (ASA consolidated) | 2026-12-05 |
| Domain | `docs/research/domain/sources/08-bkk-plan-4th-revision-status.md` | 2556 plan still in force; 4th revision is a draft (stage 11/18, expected late 2027) | News (The Nation, TCN), quoted verbatim | 2026-12-05 |
| Domain | `docs/research/domain/SOURCES.md` | Provenance table (URLs, authority, local PDFs + sha256) and **verdicts on SB's 10 rule claims** (9 confirmed, 1 clause-number correction) | Primary law via `treg` SERP + direct PDF | 2026-12-05 |
| Domain | `docs/research/domain/DOMAIN_PRIMER.md` | Plain-English rules → envelope (setback, sky plane, FAR, OSR) + checklist, worked example (SB plot as hotel/พ.5 and condo/ย.10), glossary, calls made, out of scope | Derived from `SOURCES.md` | 2026-12-05 |
| Visual References | `docs/research/references/REFERENCES.md` | SB Concept Study film (52 frames) + 104 siliconbricks.co images, tiered by relevance; extracted rule table to verify | User + siliconbricks.co | 2026-12-05 |
| Visual References | `docs/research/references/COMPETITORS.md` | 6 competitors (3D Cityplanner, Forma, TestFit, Finch, Deepblocks, Giraffe): 65 images, 60 videos (6 user-downloaded YouTube, analyzed with step-by-step timelines), 1,311 frames, tiered; 6 Vimeo not downloaded; ranked "what to steal" (edge tagging, rule-derived envelope volume + sky plane, live green/red HUD, options as columns), scope traps, tech-stack evidence (Mapbox+OSM in 5/6) | First-party competitor sites + YouTube | 2026-12-05 |
| Visual References | `docs/research/references/MEDIA_MANIFEST.md` | Every git-ignored video (65) and frame folder (61, 1,363 frames) under `references/`: source URL, who downloaded it, duration, resolution, size, sampling method, analyzing doc; Vimeo not-downloaded list; curl / yt-dlp / ffmpeg re-create recipe | ffprobe + ls on local files | 2026-12-05 |
| Technical & Tools | `docs/research/tech/TECH_RESEARCH.md` | Stack comparisons, best-current-tool discovery, adversarial verdict | `treg.to` + `Context7` | _pending_ |
| Generated Assets | `docs/research/assets/ASSETS.md` | Prompts, models, and files from `fal.ai` MCP / `forma-mcp` | `fal.ai` / `forma` | _pending_ |
| UI/UX | `docs/research/ux/` | OpenDesign / Stitch workspace links & accessibility notes | OpenDesign / Stitch | _pending_ |
