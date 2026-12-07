# Tasks: Spec 005 Plot Card Spacing & Alignment

## Story PK-113: Plot card spacing & alignment pass
- [ ] T001 [PK-113] Capture "before" screenshots (1440 / 375 px, Describe field shown) into `docs/screenshots/PK-113/`
- [ ] T002 [PK-113] Write `tests/e2e/plot-card-layout.spec.ts` (shared left edge, ≥ 8 px between stacked controls, 1440 + 375 px); see it fail on D1 / D3
- [ ] T003 [PK-113] Scope a Plot-card spacing rhythm (8 / 4 / 16 / 24 px tokens) without changing other users of `Rail.module.css`; fix D1 (Fill settings gap) and D2 (group spacing)
- [ ] T004 [PK-113] Remove the fieldset side margin (D3) and align the recommendation line (D4)
- [ ] T005 [PK-113] 2-column Draw / Clear grid with full-width Find an empty lot (D5)
- [ ] T006 [PK-113] Balance the road-width stepper (D6) and the Area / Zone baseline (D7)
- [ ] T007 [PK-113] Check other rail cards are unchanged; "after" screenshots; `docs/reviews/PK-113.md`
