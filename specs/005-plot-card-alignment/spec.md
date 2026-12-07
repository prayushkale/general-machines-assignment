# Spec 005: Plot Card Spacing & Alignment

> Created 2026-12-07 from `/feature` (all four shaping answers confirmed by the user in chat). One Story, `ui: true`.
> Linear project: **General Machines Assignment** (`PK`).

## Why

The floating Plot card's controls are cramped and do not line up. In a 1440 px review with the Ratchadamri example loaded, these were measured:

| # | Where | Defect (measured) |
|---|---|---|
| D1 | Describe it in words | The **Fill settings** button sits 0 px under the text field. |
| D2 | Search a place → Draw buttons | The caption sits 4 px under the field and the Draw buttons start 16 px later, so search and drawing read as one block. |
| D3 | Rail station / Building type | Legend and chips start 2 px right of every other control (the browser's default side margin on a fieldset). |
| D4 | Recommendation line | 12 px inset and 16 px text; its background matches the card, so it looks like stray indented text. |
| D5 | Draw a plot / Clear plot / Find an empty lot | Buttons of different widths wrap with "Find an empty lot" alone, which makes ragged rows. |
| D6 | Road width stepper | The "m" unit leaves 27 px before **+** and 8 px after **−**, so the stepper is lopsided. |
| D7 | Area / Zone facts | The bordered Zone chip and the plain Area value do not share a baseline. |

## Who and what

For everyone who uses the Plot card. Afterwards it reads as three clear groups (**find the plot**, **the road**, **the building**), every control shares one left edge, and nothing touches its neighbour.

## Scope

- **In:** the Plot card (idle and drawing toolbar) and the two parts inside it, **Describe it in words** and **Search a place**. Covers the floating desktop panel and the phone rail (< 768 px).
- **Out:** other cards (Empty lots, folded summary pill, The Cuts, drawers, the welcome card), new dividers or other visible design changes, and any change in behaviour, copy, or order of fields.

## Spacing rule (DESIGN.md tokens only)

| Between | Space |
|---|---|
| A label and its control | `--s-2` (8 px) |
| A control and the buttons that act on it | `--s-2` (8 px) |
| A control and its caption / helper text | `--s-1` (4 px) |
| Fields inside one group | `--s-4` (16 px) |
| Before a new group (find the plot → road → building) | `--s-5` (24 px) |

## Acceptance criteria

- **AC1 — One left edge:** In the Plot card, every label, legend, input, select, button, chip, caption and the recommendation line starts at the card's content edge (± 0.5 px). The two-column Area / Zone facts keep their own column, and the stepper rows are left-aligned.
- **AC2 — Nothing touches:** No interactive control sits less than 8 px below the control above it (D1). Captions are 4 px under their control.
- **AC3 — Fixed rhythm:** Vertical spacing follows the table above, and there is 24 px before the Road group and before the Rail station / Building type group (D2).
- **AC4 — Plot buttons grid:** "Draw a plot" and "Clear plot" (or the example button) are equal width side by side, and "Find an empty lot" spans the full width below them. Undo / Redo stay a joined pair on their own row (D5).
- **AC5 — Balanced stepper and facts:** The road-width stepper has equal gaps between −, the field, the "m" unit and + (D6). Area and Zone values share a baseline (D7).
- **AC6 — Recommendation line aligned:** It starts at the content edge, at caption/body size consistent with the other notes in the card, and stays readable as a status line (D4). The "Out of date" stripe still shows when stale.
- **AC7 — No regressions:** Other cards that share the Rail styles look unchanged. All controls keep ≥ 44 px hit targets (chips ≥ 36 px as today), visible focus, and no horizontal overflow at 1440 px or 375 px.
- **AC8 — Proven:** A Playwright spec checks AC1 and AC2 (shared left edge, ≥ 8 px between stacked controls) at 1440 px and 375 px. The Review Checkpoint shows before and after screenshots at 1440 px and 375 px, including the Describe field.
