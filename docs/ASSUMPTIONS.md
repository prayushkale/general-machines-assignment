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
