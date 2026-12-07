# Domain Sources: provenance

> Every rule the tool applies must trace to a row here. Retrieved 2026-12-05. Search route: Google SERP via **treg** (DataForSEO and AnyAPI, ~$0.004 total), then direct `curl` of the PDFs, then `pdftotext -layout`. Local copies are in `sources/pdf/` with sha256 in each file's frontmatter.

## Primary law (what the engine uses)

| # | Document | Authority | What we take from it | Source URL | Local file |
|---|---|---|---|---|---|
| 03 | **Bangkok Comprehensive Plan B.E. 2556** (Ministerial Regulation, Royal Gazette vol.130 pt.41 ก, 16 May 2013) | Ministry of Interior / BMA City Planning Dept | Zone FAR and OSR (all ย./พ. zones), 50 % permeable rule, condo/hotel/retail use bans by road width, 500 m station rule, FAR bonus (cap +20 %) | [download.asa.or.th/…/mr56-bma.pdf](https://download.asa.or.th/03media/04law/cpa/mr56-bma.pdf) | [sources/03](sources/03-bkk-comprehensive-plan-2556.md) |
| 04 | **Ministerial Regulation 33 (B.E. 2535)**, high-rise and extra-large buildings, consolidated | Ministry of Interior | 23 m / 10,000 m² thresholds, road ≥ 10 m / ≥ 18 m + 12 m frontage, **6 m setback**, FAR ≤ 10:1, open space 30 % / 10 % of land | [download.asa.or.th/…/mr35-33-upd69.pdf](https://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf) | [sources/04](sources/04-mr33-high-rise.md) |
| 05 | **Ministerial Regulation 55 (B.E. 2543)**, general building rules, consolidated | Ministry of Interior | Cross-check for road setback (ข้อ 41), height plane (ข้อ 44), two-road / corner (ข้อ 45–46), open space (ข้อ 33) | [download.asa.or.th/…/mr43-55-upd68.pdf](https://download.asa.or.th/03media/04law/cba/mr/mr43-55-upd68.pdf) | [sources/05](sources/05-mr55-general-building.md) |
| 06 | **Bangkok Building Control Ordinance B.E. 2544** | BMA + Bangkok Metropolitan Council | Height plane **ข้อ 49**, road setbacks ข้อ 50, open space ข้อ 52, openings ข้อ 54–55, **parking ข้อ 84**, definitions (เขตทาง, พื้นที่อาคาร, อาคารขนาดใหญ่) | [download.asa.or.th/…/bb44-03.pdf](https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf) · mirror [bsa.or.th](https://www.bsa.or.th/%E0%B8%81%E0%B8%8E%E0%B8%AB%E0%B8%A1%E0%B8%B2%E0%B8%A2/%E0%B8%82%E0%B9%89%E0%B8%AD%E0%B8%9A%E0%B8%B1%E0%B8%8D%E0%B8%8D%E0%B8%B1%E0%B8%95%E0%B8%B4%E0%B8%81%E0%B8%A3%E0%B8%B8%E0%B8%87%E0%B9%80%E0%B8%97%E0%B8%9E%E0%B8%A1%E0%B8%AB%E0%B8%B2%E0%B8%99%E0%B8%84%E0%B8%A3-%E0%B9%80%E0%B8%A3%E0%B8%B7%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B8%84%E0%B8%A7%E0%B8%9A%E0%B8%84%E0%B8%B8%E0%B8%A1%E0%B8%AD%E0%B8%B2%E0%B8%84%E0%B8%B2%E0%B8%A3-%E0%B8%9E%E0%B8%A8-2544.html) | [sources/06](sources/06-bma-building-control-ordinance-2544.md) |
| 07 | **Building Control Act B.E. 2522**, ss. 9–10, consolidated | Parliament | Which wins when an MR and the Bangkok ordinance both cover a point. Our policy: **apply all, take the strictest** | [download.asa.or.th/…/cba22-upd60.pdf](https://download.asa.or.th/03media/04law/cba/cba22-upd60.pdf) | [sources/07](sources/07-building-control-act-2522-s9-s10.md) |
| 10 | **MoNRE notification on projects needing an EIA report, B.E. 2566** (Royal Gazette vol. 141 special pt. 4 ง, 5 Jan 2567) **+ amendment No. 2, B.E. 2568** (vol. 142 special pt. 260 ง, 31 Jul 2568, in force 1 Aug 2568) | Ministry of Natural Resources and Environment | EIA trigger (PK-84): ข้อ 3; Annex 4 **row 30** hotel ≥ 80 rooms or ≥ 4,000 m², **row 31** residential ≥ 80 units or ≥ 4,000 m², **row 27** (as replaced 2568) high-rise / extra-large retail or office, whole building or ≥ 10,000 m² | [ratchakitcha.soc.go.th/documents/15925.pdf](https://ratchakitcha.soc.go.th/documents/15925.pdf) · [download.asa.or.th/…/ma68(02)-10.pdf](https://download.asa.or.th/03media/04law/eqa/ma68(02)-10.pdf) | [eia-trigger.md](eia-trigger.md) |

## Secondary / context

| # | Document | Use | URL | Local file |
|---|---|---|---|---|
| 08 | News on the 4th-revision draft plan (The Nation 10 Nov 2026; TCN 30 Sep 2026) | Confirms the **2556 plan is still in force**; the new plan is expected late 2027 | [nationthailand.com/…/40073336](https://www.nationthailand.com/business/property/40073336) · [thailand-construction.com/…](https://thailand-construction.com/thailand-consumers-council-warns-bangkok-draft-plan-cuts-5-water-retention-sites-as-objections-close-9-november-2026/) | [sources/08](sources/08-bkk-plan-4th-revision-status.md) |
| 00–01 | Assignment overview and brief (hiring MCP) | The spec | (hiring MCP server) | [sources/01](sources/01-assignment-brief.md) |
| 02 | Silicon Bricks site text | Benchmark product; source of the 10 claims checked below | [siliconbricks.co](https://siliconbricks.co) | [sources/02](sources/02-siliconbricks-pages.md) |

**Why ASA-hosted copies:** the Association of Siamese Architects (สมาคมสถาปนิกสยาม) publishes text PDFs of building law with the amendments merged in. The official gazette (ratchakitcha.soc.go.th) only has each amendment as a separate scan. The 2556 plan PDF is the gazette text itself; its metadata shows it was authored by สำนักผังเมือง กทม.

## The 10 rule claims from SB's film (REFERENCES.md): checked against the law

| # | SB claim | Verdict | What the law actually says |
|---|---|---|---|
| 1 | Zone พ.5 = main commercial centre, plan cl.7(4)(จ) | ✅ **Confirmed exactly** (also restated in ข้อ 22 para 1) | "ศูนย์พาณิชยกรรมหลัก … ระดับภูมิภาคเอเชียตะวันออกเฉียงใต้"; split into areas พ.5-1 to พ.5-7, red on the map |
| 2 | FAR ≤ 10:1, plan cl.22 para 3(1) | ✅ **Confirmed** | ข้อ 22 para 3 (1), gazette p.50 |
| 3 | OSR ≥ 3 %, cl.22 para 3(2) | ✅ **Confirmed** | "% of total floor area", not of land area |
| 4 | FAR bonus +20 % (cl.57) vs MR 33 cl.5 cap 10:1 → "not settled" | ✅ **Confirmed for พ.5** | ⚠ **Not a conflict in ย.10**: 8 × 1.2 = 9.6 < 10 |
| 5 | Planted permeable ≥ 763 m² on 6,400 m² | ✅ **Formula confirmed** | 50 % of required open space. 763 m² implies SB's design GFA ≈ 50,900 m², so the number depends on the design |
| 6 | Road ≥ 18 m if > 30,000 m²; frontage ≥ 12 m, MR 33 cl.2 para 1 | ✅ **Confirmed** (minor: the 18 m rule is **para 2**; para 1 is ≤ 30,000 m² → road ≥ 10 m) | |
| 7 | Height ≤ 2 × distance to the far side of the road, BMA 2544 cl.49 para 1; 72 m at the street | ✅ **Confirmed** | 2 × (30 m road + 6 m setback) = 72 m ✓ |
| 8 | Setback ≥ 6 m all boundaries (high-rise), MR 33 cl.4 | ✅ **Confirmed** | Also applies **below ground** (basements) |
| 9 | Parking: retail 1/20 m², residential 1/unit, min 1/120 m², BMA cl.85 | ⚠ **Numbers right, clause wrong** | The rates are in **ข้อ 84** (3), (5), (16). ข้อ 85 is only the mixed-use method |
| 10 | Retail > 10,000 m² needs road ≥ 16 m; hotel > 80 rooms needs road ≥ 12 m, plan cl.22(9) | ✅ **Confirmed** (ข้อ 22 para 2 (8) hotel, (9) retail) | Each also has the alternative "or within 500 m of a station platform" (ข้อ 37) |

## Not yet verified (leads, not facts)

- The legal basis for the 2556 plan still applying after its 5-year term (ข้อ 1). See file 08.
- Special height-control areas (airport approach, Rattanakosin and similar royal-decree zones). Out of scope for our chosen sites; would need checking for any other site.
- Planned road-widening reserves in the plan's transport map (2556 ข้อ 44–45). These can override a plot edge.
- Zone boundaries (the plan's land-use map) and real road right-of-way widths. **These are data sources for Stage 2**, not rules.
