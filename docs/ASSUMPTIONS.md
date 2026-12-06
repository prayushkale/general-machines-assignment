# Assumptions, Limitations & Autopilot Decisions

> Living log. Add a row the moment an assumption is made or a limitation is found. Update the status when it is confirmed or proven wrong.
> Types: `assumption` · `limitation` · `autopilot-decision` (a question autopilot answered itself: write the question, options, choice and why).
> Status: `open` · `confirmed` · `wrong`. Rows are append-only (this file merges with `merge=union`), so change a status by appending a new row for the same statement.

| Date | Stage / Ticket | Type | Statement | Status | Link |
| --- | --- | --- | --- | --- | --- |
| 2026-12-06 | feature (spec 002) | assumption | UI stories PK-54…PK-73 skip OpenDesign mock-ups; each story updates DESIGN.md itself (user-approved in /grill-me) | confirmed | specs/002-overnight-improvements/spec.md |
| 2026-12-06 | PK-65 | assumption | No Google Maps SDK: Esri satellite (public referrer-locked key) + Google Maps / Street View link-outs (Google ToS + no Thai photoreal 3D) | confirmed | docs/research/tech/MAP_VIEWS_RESEARCH.md |
| 2026-12-06 | PK-59 | assumption | Three clicked points always complete to a parallelogram D = A + C − B; no triangle option | confirmed | specs/002-overnight-improvements/spec.md |
| 2026-12-06 | PK-55 | assumption | Office-over-retail must be majority office; podium shrinks to ≥ 1 floor, else the card explains | confirmed | specs/002-overnight-improvements/spec.md |
| 2026-12-06 | PK-64 | limitation | "Empty lots" = OSM "possibly vacant" tags only, not checked on site; no for-sale data exists publicly | confirmed | docs/research/tech/MAP_VIEWS_RESEARCH.md |
| 2026-12-06 | PK-70 | assumption | "Cloud platform APIs" = Claude API via a Cloudflare Worker; key server-side only (ADR-001 amendment) | confirmed | specs/002-overnight-improvements/spec.md |
| 2026-12-06 | PK-72 | assumption | "Translator for the PDF" = cited Thai legal clauses translated at build time by the build session; machine translation, labelled | confirmed | specs/002-overnight-improvements/spec.md |
| 2026-12-06 | PK-68 | assumption | Narration uses browser Web Speech API (free, varies by OS voice), fixed templates, on by default with mute | confirmed | specs/002-overnight-improvements/spec.md |
| 2026-12-06 | PK-54 | assumption | The String line needed `src/map/threeLayer.ts` and camera easing `src/map/maplibre.ts`, outside the story's `touches` (src/ui/**); both are small, additive and covered by the existing e2e | open | docs/reviews/PK-54.md |
| 2026-12-06 | PK-54 | limitation | The radial verdict ring and assumptions accordion height animation use newer CSS (`@property`, `::details-content`); older browsers show the final state without the animation | confirmed | src/ui/VerdictBar.module.css |
| 2026-12-06 | PK-54 | assumption | Impeccable pass kept two detector flags on purpose: the tape-measure ribbon (user pick #5) and the snap overshoot, now used only by the String line signature | open | docs/reviews/PK-54.md |
| 2026-12-06 | PK-55 | autopilot-decision | Q: How should the "Mostly retail" note reach the design card when the story touches only src/domain/**? · Options: a) new optional `Design.note` + a 2-line render in `src/ui/DesignDock.tsx`, b) append it to a checklist row note (drawer only), c) put it in `failReason` (would mark a working design as failing) · Chose: a because the AC asks for the note on the card and PK-54 (the parallel UI pass) has merged · Reverse by: drop the `d.note` span in DesignDock.tsx and read the note from the checklist instead | open | docs/reviews/PK-55.md |
| 2026-12-06 | PK-55 | assumption | The podium shrinks for `office-retail` only; `hotel-retail` (PK-56) and `mixed` keep their own sizing rules | open | src/domain/design/solve.ts |
| 2026-12-06 | PK-55 | assumption | The note names the floor-area cap when the design reaches its cap (within 1 m²), otherwise the height limit; a per-use cap (ข้อ 22) is not named separately | open | src/domain/design/solve.ts |
| 2026-12-06 | PK-55 | limitation | The note is set only on working designs (a failing one shows its fail reason); on the default 80 m square every "mostly retail" design fails, so the note's card rendering is checked in jsdom, not in the live browser | open | docs/reviews/PK-55.md |
| 2026-12-06 | PK-55 | limitation | Some office-retail results change even where the old pick already had office ≥ retail: the other envelope class (high/low) loses a shop floor, becomes feasible or larger, and wins. The reviewer's sweep found 284 such designs; floor area only went up (e.g. 20 m square, 10 m road, slab: 640 → 1,472 m²). The Ratchadamri benchmark (30 m road) is unchanged | open | docs/reviews/PK-55.md |
| 2026-12-06 | PK-55 | assumption | The AC6 parking-failure test fixture moved from a 50 m to a 60 m square: the 50 m square now fits once its shop podium drops to one floor (fewer spaces needed) | confirmed | src/domain/design/solve.test.ts |
