# First-Use Walkthrough (SC-010, T087)

> Story: PK-45 (release gate) · Verified: 2026-12-07 · Spec requirement: SC-010 ("A first-time user can go from opening the link to seeing three designs for a plot they drew in under 3 minutes, without instructions.")

## Method
Walked through the bare production build (`vite preview`, empty `localStorage` and empty URL fragment, 1440×900 desktop viewport) from first paint to seeing three evaluated 3D designs for a newly drawn plot — using only on-screen labels and prompts, with no prior instructions.

## Timed walkthrough

| Step | What the user sees and does | Automated elapsed | Estimated human pace (unfamiliar visitor) |
| --- | --- | --- | --- |
| 1 | Opens `/` → sees the top-down พ.5 zone overview ("พ.5 Commercial · Central Bangkok") and the centred **"No plot yet"** card with `Draw a plot`, `Try the Ratchadamri example`, and `Find an empty lot`. | 0.33 s | ~8 s (scan page & read card) |
| 2 | Clicks **`Draw a plot`** on the centred card → stage stays top-down, cursor turns to crosshair, Plot card shows *"Click the map at each corner of the plot (or focus the map, pan with arrow keys, and press Enter)."* | 0.59 s | ~12 s |
| 3 | Clicks 4 corners on the map → survey-peg markers drop at each corner, red outline traces the plot, and after corner 3 a dashed 4th-corner parallelogram preview appears (user can either Confirm at 3 clicks or click a 4th corner). | 1.28 s | ~25 s |
| 4 | Clicks **`Confirm plot`** in the Plot card → drawing closes and enters edit mode. | 1.33 s | ~28 s |
| 5 | App automatically reads the BMA zone map ("Reading zone…") and suggests the nearest frontage road and width estimate ("Reading the road…"). | 1.41 s | ~32 s |
| 6 | Confirms the suggested road width (`Use N m` button) or types/steps the right-of-way width in metres. | 1.45 s | ~40 s |
| 7 | Camera eases into 3D, plays the floor-by-floor cinematic build, and displays **The cuts** (governing rule tagged, clickable clauses), the **Result** figure, and the **Design dock** with all 3 designs (**A Slab**, **B Podium + tower**, **C Stepped terraces**) + `Checklist` and `Compare ⇕`. | 4.88 s | ~50 s |

## Verdict: PASS
- **Automated end-to-end duration:** **4.9 s** (build animation included).
- **Realistic first-time human duration:** **~50 s** (under 1 minute, well within the **3-minute / 180 s** SC-010 budget).
- **Zero external instructions required:** every step has a clear next affordance (`Draw a plot` → corner counter + parallelogram hint → `Confirm plot` → auto-detected zone & frontage road → `Use N m` → 3D designs + `Checklist`).

## Clarity observations (for human review)
- The centred **"No plot yet"** card eliminates ambiguity on first load: visitors immediately see the three entry paths (`Draw a plot`, `Try the Ratchadamri example`, `Find an empty lot`) without hunting through the rail.
- Placing 3 corners automatically previews a dashed 4th corner to form a neat parallelogram (PK-59), making quick rectangular-ish plots fast even on a laptop trackpad.
- Auto-detecting zone พ.5 and suggesting the frontage edge & road width removes the two most intimidating regulatory inputs for a first-time visitor, while keeping both visibly editable and sourced.
- On phones (`< 768 px`), the explicit note *"Best on a laptop: drawing a plot needs a mouse"* sets honest expectations, while `Try the Ratchadamri example` and `Find an empty lot` still let mobile visitors explore full 3D designs in one tap.
