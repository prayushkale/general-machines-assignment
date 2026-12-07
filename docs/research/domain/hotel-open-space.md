# Does a hotel count as "residential" for open space? (PK-88)

**Date:** 2026-12-07 · **Ticket:** [PK-88](https://linear.app/pk-projects/issue/PK-88) · **Sources:** [`sources/09-residential-vs-public-building-definitions.md`](sources/09-residential-vs-public-building-definitions.md), [`sources/04-mr33-high-rise.md`](sources/04-mr33-high-rise.md) (MR 33 ข้อ 6), [`sources/06-bma-building-control-ordinance-2544.md`](sources/06-bma-building-control-ordinance-2544.md) (BMA ข้อ 52)

## Answer

**10 % of the land.** A hotel is a public building (อาคารสาธารณะ), not a residential building (อาคารอยู่อาศัย), for the open-space rule. The app already does this: `hasResidential("hotel-retail")` is `false`, so `landShare` is 0.1. **No code change.**

**Confidence: medium-high.** The primary law texts support it directly (below). No official ruling, court case or Department of Public Works and Town & Country Planning circular on this exact question was found, so it is not proven beyond doubt. A 2012 Chulalongkorn thesis on hotel permits might say more, but its PDF timed out twice (`cuir2.car.chula.ac.th`) and was not read.

## The question

High-rise and extra-large buildings must leave open land (ที่ว่าง: no roof or structure over it):

- **(1)** residential buildings (อาคารที่อยู่อาศัย / อาคารอยู่อาศัย): **30 %** of the land
- **(2)** commercial buildings, factories, **public buildings** and other buildings not used for living: **10 %**, but **30 %** if the building is also used for living

The rule is in MR 33 ข้อ 6 (high-rise, national), BMA 2544 ข้อ 52 (Bangkok) and MR 55 ข้อ 33 (ordinary buildings, national; measured against the largest floor, not the land). All three split buildings into the same two groups. The wording differs slightly: MR 55 (1) also names multi-family residential (อาคารอยู่อาศัยรวม), and the BMA and MR 55 versions list row houses (ห้องแถว, ตึกแถว) in group (2).

## The two readings

| | Reading A: hotel = residential (30 %) | Reading B: hotel = public building (10 %) |
|---|---|---|
| Text it rests on | อาคารอยู่อาศัย = a building people normally live in **day and night, permanently or temporarily** (MR 55 ข้อ 1; BMA ข้อ 5(112)). Hotel guests stay overnight, temporarily | อาคารสาธารณะ = a building for public gathering for … **commerce**, **"such as … hotels (โรงแรม) …"** (MR 55 ข้อ 1; BMA ข้อ 5(109)). Group (2) lists อาคารสาธารณะ by name |
| How specific | General: describes a kind of use | Specific: names the hotel itself |
| Effect on group (2) | If every hotel were residential, the proviso "also used for living → 30 %" would apply to every hotel. Naming hotels as public buildings would then do nothing in any open-space clause | Every word of both definitions keeps a job |

## Why reading B wins

1. **The specific beats the general.** Both laws name โรงแรม as an example of a public building. Group (2) names public buildings. A rule that names the thing outranks a broad description that might include it.
2. **The law keeps hotels apart from housing as building types.** Both MR 55 ข้อ 1 and BMA 2544 ข้อ 5(79) define hotel on its own ("a hotel under the Hotel Act"). The BMA multi-family residential definition (ข้อ 5(113)) adds dormitories (หอพัก) **but not hotels**. Parking (ข้อ 84) gives hotels their own rate (84(2)) apart from multi-family housing (84(3)). Where the drafters wanted another lodging type counted as housing, they said so (dormitories); they did not for hotels. Hotel *rooms* are grouped with homes only in physical-standard tables (ceiling height MR 55 ข้อ 22: "ห้องที่ใช้เป็นที่พักอาศัย … ห้องพักโรงแรม" 2.60 m; BMA lighting and ventilation tables: "ห้องพักในโรงแรม อาคารอยู่อาศัยรวม", "ห้องพักในโรงแรมหรืออาคารชุด"). Those set room standards; they do not classify the building.
3. **"Temporarily" can mean something without reaching hotels.** It can cover homes lived in only part of the time (holiday homes, staff quarters). This is our reading; the law gives no examples.
4. **MR 33 has no definition of its own.** It defines neither term (its ข้อ 1 has about 17 definitions, none of them these two). The natural reading borrows the definitions of the sister laws, MR 55 and the BMA ordinance, which both put hotels under public buildings. In Bangkok, BMA ข้อ 52 applies anyway and uses its own ข้อ 5 definitions.

## When the choice matters

The app requires the larger of two amounts: OSR × floor area and the land share × plot area (`openSpaceRequired`, `src/domain/rules/limits.ts`).

- **Ratchadamri example at the FAR cap:** no difference. 30 % of 6,400 m² = 1,920 m², the same as the OSR minimum, so the OSR already needs as much as reading A would.
- **Below the cap** (for example a hotel at half the maximum floor area on the same plot): the OSR minimum falls to about 960 m². Reading B needs 960 m² (10 % = 640 m², so the OSR governs). Reading A would need 1,920 m². Under reading A, the hotel's footprint could be at most 70 % of the plot instead of 85 % (960 m² is 15 % of 6,400 m²). The 10 % land share only governs once the OSR minimum drops below 640 m².
- **Mixed use** (`mixed`, hotel + condo): already 30 %, because it contains housing (group (2) proviso). Nothing changes.

## What would change the answer

An official ruling (a Department of Public Works and Town & Country Planning circular, a BMA Department of City Planning interpretation, or a Council of State opinion) saying hotels are residential for ข้อ 6 / ข้อ 52. If one turns up: make `hasResidential("hotel-retail")` return `true` (`src/domain/scenario/scenario.ts`), and add a below-cap hotel test where the land share governs (see "When the choice matters").

## Recorded in

`docs/ASSUMPTIONS.md`, row dated 2026-12-07, PK-88.
