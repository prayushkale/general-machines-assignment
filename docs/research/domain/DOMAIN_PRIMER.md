# Domain Primer: what a Bangkok plot is allowed to hold

> Plain-English summary of [SOURCES.md](SOURCES.md). Every number below is linked to a clause read in the primary text on 2026-12-05. Nothing here is a tech choice.

## 1. The question a developer asks

"I own this plot. How big, how tall, and what shape of building can I put on it?" In Bangkok, the answer comes from **three layers of law** on top of each other. The tightest rule wins:

1. **The city plan (zoning)**, [Bangkok Comprehensive Plan 2556](sources/03-bkk-comprehensive-plan-2556.md). It says *what* may be built in each colour zone, and *how much* (FAR, OSR). It is still in force; the new 4th-revision plan is a draft expected late 2027 ([08](sources/08-bkk-plan-4th-revision-status.md)).
2. **Big-building rules**, [MR 33](sources/04-mr33-high-rise.md). They apply once a building is **≥ 23 m tall** or **≥ 10,000 m²**: a 6 m setback all round, a road at least 10 m or 18 m wide, FAR ≤ 10, and 30 % open land for housing.
3. **Everyday building rules**, the [Bangkok ordinance 2544](sources/06-bma-building-control-ordinance-2544.md) (with [MR 55](sources/05-mr55-general-building.md) as the national twin). They cover the **height plane from the road**, road setbacks, open space and parking.

When the national and Bangkok rules overlap, the Building Control Act ss. 9–10 ([07](sources/07-building-control-act-2522-s9-s10.md)) decides which applies. **Our call:** apply all of them and take the strictest, and show which clause governed.

## 2. The rules that shape the "allowed space" (the envelope)

| Rule | What it does to the 3D shape | Source |
|---|---|---|
| **Setback** (ระยะร่น) | Shrinks the usable footprint inward from **every plot edge**. Towers: **6 m on all sides, basements included**. Low-rise: 2–3 m from neighbours. From the road: road width ÷ 10 (roads 10–20 m) or 2 m (roads > 20 m) | MR 33 ข้อ 4; BMA ข้อ 50, 54–55 |
| **Height plane** ("sky plane") | A **sloped ceiling** rising from the road. Height at any point ≤ **2 × the horizontal distance to the far side of the nearest road**. The tower can rise higher the further back it sits | BMA ข้อ 49; MR 55 ข้อ 44 |
| **FAR** (floor area ratio) | Caps **total floor area** = FAR × plot area. It does not draw a shape; it limits how much of the envelope can be filled | Plan ข้อ 8–22; MR 33 ข้อ 5 |
| **OSR** (open space ratio) | Open, unroofed land ≥ OSR × **total floor area**. **The more you build, the more ground you must leave open**, so the footprint shrinks as GFA grows | Plan ข้อ 4, 8–22 |
| **Open space by land** | Housing: ≥ **30 % of the plot** open. Commercial: ≥ 10 % | MR 33 ข้อ 6; BMA ข้อ 52 |
| **Permeable green** | ≥ **50 % of the required open space** must be planted, permeable ground | Plan ข้อ 8–22 para 3(2) |

**The key interaction:** max footprint = plot area − max(OSR × GFA, 30 % × plot), and it must also fit inside the setback polygon. Floors ≈ GFA ÷ footprint, and the height must stay under the sky plane. Change one input and all of these move.

## 3. The rules that say pass / fail (the checklist)

- **Road access** (MR 33 ข้อ 2): a tower or a building ≥ 10,000 m² needs a frontage ≥ 12 m on a road with right-of-way **≥ 10 m**. If GFA > 30,000 m², the road must be **≥ 18 m**. *A narrow road caps the building size.*
- **Use allowed in zone** (plan para 2 of each zone): in ย.5–ย.7, a condo > 10,000 m² needs a road ≥ 30 m or a rail-station platform within 500 m. In ย.8–ย.10 condos have no size limit. Hotels > 80 rooms and retail > 10,000 m² have their own road-width conditions.
- **Parking** (BMA ข้อ 84): condo **1 per unit**. For a "large building" (> 2,000 m²), at least 1 per 120 m². Take the greater.
- **FAR bonus** (plan ข้อ 51–57): up to +20 % for affordable housing, rain-water retention or green certification. **Off by default.** In พ.5 it clashes with MR 33's 10:1 cap; in ย.10 it does not (9.6 < 10).

## 4. Worked example: SB's demo plot (checks our reading against theirs)

Ratchadamri Rd, **6,400 m²**, zone **พ.5**, road **30 m**, hotel/commercial use.
- GFA ≤ 10 × 6,400 = **64,000 m²**. MR 33 caps it at 10:1 as well. Road 30 ≥ 18 → GFA over 30,000 is allowed ✓.
- Open space ≥ max(3 % × 64,000 = **1,920 m²**, 10 % × 6,400 = 640) → footprint ≤ **4,480 m²**. Permeable ≥ 960 m².
- Setback 6 m. Height at the setback line = 2 × (30 + 6) = **72 m**. It rises further back, which matches SB's "72 m at the street / 208 m at the back" ✓.

**Same plot as a condo in ย.10:** GFA ≤ 8 × 6,400 = **51,200 m²**. Open space ≥ max(4 % × 51,200 = 2,048; 30 % × 6,400 = 1,920) = **2,048 m²** → footprint ≤ 4,352 m². Parking ≥ max(units, 51,200 ÷ 120 = 427).
- **Narrow the road to 12 m and the answer changes:** GFA is capped at **30,000 m²** (MR 33 ข้อ 2).
- **Below 10 m, no high-rise or ≥ 10,000 m² building is allowed at all.**
- This is the "change the road, everything updates" moment from the brief.

## 5. Glossary

| Term | Thai | Meaning |
|---|---|---|
| FAR | อัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดิน | Total floor area ÷ plot area. A cap on how much you can build |
| OSR | อัตราส่วนของที่ว่างต่อพื้นที่อาคารรวม | Open land ÷ total floor area. A minimum, measured against floor area |
| GFA | พื้นที่อาคารรวม | Gross floor area: every floor people can use, balconies included |
| Open space | ที่ว่าง | Land with nothing roofed over it. Pools and outdoor parking count, as do structures ≤ 1.2 m high |
| Setback | ระยะร่น | Minimum distance from the building to a plot edge or road |
| Right-of-way | เขตทาง | Full road width between property lines (lanes, footpaths, drains). **This is "road width" in every rule** |
| Sky plane | (ข้อ 49) | The sloped height limit, 2:1 from the far side of the road |
| High-rise | อาคารสูง | ≥ 23 m tall → MR 33 applies |
| Extra-large building | อาคารขนาดใหญ่พิเศษ | ≥ 10,000 m² → MR 33 applies |
| Large building | อาคารขนาดใหญ่ | > 2,000 m² (BMA) → parking min 1/120 m² |
| Condo | อาคารอยู่อาศัยรวม / อาคารชุด | Multi-family residential building |
| Zone codes | ย. / พ. | ย. = residential: ย.1–4 yellow, ย.5–7 orange, ย.8–10 brown. พ. = commercial, red (plan ข้อ 7) |
| Rai / ngan / sq. wah | ไร่ / งาน / ตารางวา | Thai land units: 1 rai = 1,600 m² = 4 ngan; 1 sq. wah = 4 m² |

## 6. Calls made (reasons in one line each)

1. **Use the 2556 plan, not the draft:** it is the law in force; the draft is at stage 11 of 18.
2. **Strictest rule wins:** the Act allows both sources, and a feasibility tool should never over-promise.
3. **Road width means right-of-way (เขตทาง):** the BMA definition says so; the user can edit it.
4. **FAR bonus off by default:** it needs conditions the developer must choose, and it is legally disputed in พ.5.
5. **Parking area counts towards GFA (assumption):** neither definition excludes it. Flag it in the UI and revisit in Stage 1b.
6. **Zones (user decision, 2026-12-05):**
   - **Primary zone: พ.5**, SB's exact demo zone (Ratchadamri). It lets us check our numbers against SB's: 64,000 m², 72 m, 6 m. Condos are legal in พ.5 (ข้อ 22 lists no condo limit), so the condo case can run in this same zone.
   - **Second zone: ย.10**, a residential zone with condos of any size, only if time allows.
   - The rule engine is driven by a per-zone table, so adding ย.10 is a data change, not a code change.

## 7. Out of scope (stated, not ignored)

The EIA report itself (the tool only says whether one is required: MoNRE notification 2566 Annex 4 rows 27, 30 and 31, see `eia-trigger.md`, PK-84), shadow studies, fire and egress detail, airport and Rattanakosin height zones, planned road-widening reserves, the two-road / corner height rules (MR 55 ข้อ 45–46, maybe later), and the 80 m-road height exception (BMA ข้อ 49 para 2).
