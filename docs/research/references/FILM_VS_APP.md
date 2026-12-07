# Ratchadamri: the app compared with the Silicon Bricks concept film

> Audit done 2026-12-07. Sources:
> - The film `concept-film.mp4`, read at full resolution, every screen.
> - The app's live output at http://localhost:5173 ("Try the Ratchadamri example", hotel with retail below, 30 m road): the cuts, the Compare table, and the checklists and floor stacks for A and B.
> - The code in `src/domain/**`.
> - The archived law texts in `docs/research/domain/sources/`.
>
> The film's figures are Silicon Bricks' claims (see `REFERENCES.md`). Where the film and the law disagree, the law wins.

**Short answer.** The app reads the law the way the film does. The legal limits match. Most of the visible differences come from one thing: the film designs to a **฿2.35 bn budget** (about 50,900 m²). The app has no budget, which is a non-goal (`specs/001-plot-feasibility-tool/spec.md:422`), so it always fills the 64,000 m² cap. The audit found one real calculation error (PK-83), one missing legal rule (PK-84), and some smaller errors in data and citations (PK-85 to PK-89).

## A. Same law, same number

| Item | Film | App | Law |
|---|---|---|---|
| Plot | 6,400 m², 4 rai 0 ngan 0 wah, 80 m sides | same | ✓ |
| Zone | พ.5, FAR 10:1, OSR 3 % | same | Plan 2556 ข้อ 22 ✓ |
| Floor-area cap | 64,000 m² | 64,000 m² | ข้อ 22 para 3(1) ✓ |
| Setback | 6 m on every boundary | 6 m | MR 33 ข้อ 4 ✓ |
| Height | 72 m at the street, 208 m at the back | 72 m / 208 m | 2×(30+6) and 2×(30+74), BMA ข้อ 49 ✓ |
| FAR bonus | +20 % (12:1) against the MR 33 ข้อ 5 cap of 10:1: "not settled", counted at 10:1 | same ("To settle") | ✓ |
| Use tests | hotel over 80 rooms → road ≥ 12 m; retail over 10,000 m² → road ≥ 16 m | same | ข้อ 22 para 2(8)(9) ✓ |
| Road and frontage | ≥ 18 m above 30,000 m²; frontage ≥ 12 m | same in the checklist | MR 33 ข้อ 2 **para 2**. The film says para 1, which is wrong (`SOURCES.md:34`). |
| Parking rates | retail 1 per 20 m²; hotel by rooms; at least 1 per 120 m² | same formulas | BMA ข้อ 84. The app's hotel formula gives the film's **58 spaces for 437 rooms** exactly. Retail 8,138 ÷ 20 = 407 ✓ |
| OSR basis | 3 % of the design's floor area (1,525 m² for 50,848 m²) | 3 % of the design's floor area | ✓ |
| Planted ground | 50 % of the required open space (763 m²) | 50 % (960 m²) | ✓ Same rule. Only the floor area differs. |

## B. Different because of scope (not errors)

- **Budget, cost and residual.**
  - In the film, options A, B and C come to 50,956, 49,662 and 50,848 m² (FAR 7.96, 7.76, 7.94).
  - In the app, all three are 64,000 m² (FAR 10.00).
  - Rooms, parking, open space, planted area and storeys all follow from this difference.
- **Not built in the app:** the shadow study, the xlsx register, and the "135 rules / 1,221-rule library". A checklist export is story PK-48.
- **Check counts.** The film shows 18 comply, 4 to settle, 7 on drawings (29 rows). The app shows 10 pass, 0 fail, 1 to settle, 4 on drawings (15 rows). The film's extra rows are for information only: hotel type, department-store class, hotel licence, distance to temples, separating hotel from retail, and the energy code threshold.

## C. Different because of assumptions (not law)

| | Film | App |
|---|---|---|
| Hotel gross area per key | about 60–65 m² ("4 to 5 star") | about 53 m² (40 m² net ÷ 0.75 efficiency) |
| Hotel floor-to-floor | about 3.6 m | 3.2 m (retail 4.5 m, parking 3.0 m) |
| A | full-width block: 21 storeys, 79 m, 438 rooms | 20 m-deep slab: 41 floors, 132.6 m, 847 rooms (901 before PK-83: the extra parking takes floor area from rooms; 825 before PK-90 split the last parking floor with hotel rooms) |
| B | slim tower with a pool deck: 31 storeys, 114 m, 474 rooms | podium and tower: 26 floors, 85.4 m, 730 rooms (since PK-75's trimmed parking) |
| C | stepped terraces: 13 storeys, 51 m, 437 rooms | stepped terraces: 13 floors, 43.8 m, 730 rooms (690 before PK-90 split the last parking floor with hotel rooms) |
| Parking required / provided | A and C: 465 / 497; B: 388 / 449 | A: 534 / 534; B: 535 / 535; C: 535 / 535. Since PK-83 the 1 per 120 m² minimum counts the parking floors (64,000 m² ÷ 120 = 534); before it, A was 423 / 440 and C 531 / 606. Since PK-90 the last podium parking floor holds only the spaces still needed and the rest of it is hotel; before it, A was 534 / 572 and C 534 / 606 |
| Open space | A and C: 36 % of the plot; B: 49 % | A: 79 %; B and C: 30 % |

The user chose to keep these assumptions. They are not tickets.

## D. Problems found (Linear)

| Ticket | Priority | Finding |
|---|---|---|
| PK-83 | High | The large-building parking minimum of 1 per 120 m² (BMA ข้อ 84(16)) is computed on floor area **without** the parking floors (`solve.ts:307-313`). The law counts every usable floor (ข้อ 5(62)), and the app itself counts parking toward FAR. With every floor counted, option A needs 534 spaces and has 440, so it **fails**. B and C need 534 and have 606. |
| PK-84 | Medium | The EIA row says "Known gap". A hotel with 80 or more rooms, or 4,000 m² or more, needs a report (the film says "Report required"). The app's 690–901 rooms are well past that. The primary notification must be archived first. |
| PK-85 | Medium | The example preset sets `nearStation: false`, but the plot is inside BTS Chit Lom's 500 m zone in the app's own station data. |
| PK-86 | Low | The "Road and frontage" card says "Road ≥ 10 m" and cites para 1. For 64,000 m², the rule is ≥ 18 m, para 2. |
| PK-87 | Low | The "FAR bonus" card cites only ข้อ 51. The +20 % cap is ข้อ 57. |
| PK-88 | Low | Research: is a hotel "residential" for open space (30 % vs 10 % of the land)? There is no effect at Ratchadamri at the cap, where 30 % of the land is 1,920 m², the same as the OSR. |
| PK-89 | Low | The parking row should show the split by use (retail 448 + hotel 83) and say which readings of the law it uses. Blocked by PK-83 and PK-75. |

## Film figures used (for later re-checks)

| Time | What the film shows |
|---|---|
| 0:22 | **Land.** 6,400 m²; 4-0-0; 80 m on Ratchadamri Rd. The road is 30 m: "30 m or more … a court found 37 m. The lower end is used." Zone พ.5, FAR 10:1, OSR 3 %, "about 97 % sure". |
| 0:32 | **Permitted.** 64,000 m²; FAR 10:1; 72–208 m from the street side to the back; 6 m on every boundary; "All 23" parameters. |
| 0:44–0:46 | **By-use table.** Hotel: parking "Retail 1 per 20 m²; Hotel by rooms; min 1 per 120 m²". Hotel type 1 is ≤ 50 rooms. Department store from 300 m². EIA for hotels from 80 rooms or 4,000 m² (row 30). Residential EIA from 80 units or 4,000 m² (row 31). |
| 0:53 | **Budget.** ฿2.40 bn builds 53,132 m² (83 %, FAR 8.30): 14 storeys, 55 m, 476 rooms, ฿2.1–2.7 bn. At ฿4.95 bn: "the law is the limit", the cap is reached with ฿1.88 bn to spare (20 storeys, 76 m, 663 rooms). The rate is ฿56,000–68,000 per m² for "4 to 5 star". |
| 1:12 | **Options table at ฿2.35 bn.** See sections B and C. Construction ฿2.0–2.6 bn; residual ฿0.21–2.05 bn. |
| 1:22 | **Option C.** 18 comply / 4 to settle / 7 on drawings; retail 8,138 m², 437 rooms. |
| 1:32 | **Parking.** 465 required (retail 407 + hotel 58); 264 below ground and 233 on 2 podium floors, "they count in the built-up area"; 2 points to settle. |
| 1:52 | **EIA, shadow and energy.** EIA "Report required" (437 rooms). Shadow study by the ONEP method, 3 dates, 07:00–17:00. Energy code (BEC) from 2,000 m². |
| 1:57 | **Shadow on 21 December at 15:00.** 3 neighbours lose sun, 2 fall below 2 hours, 0 lose it all. |
| 2:00 | **Register.** OSR ≥ 3 % of GFA = 1,525 m², proposed 2,331 m² (4.6 %). Planted ≥ 763 m². Building class MR 33. Road ≥ 18 m / ≥ 12 m, actual 30 m / 80 m, marked "Confirm width". 25 checks, 135 rules. |
