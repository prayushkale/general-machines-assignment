# Tasks: Spec 003 Muted by default

## Story PK-91: Narration and sound effects start muted; unmuting is remembered (S17)

- [ ] T001 [PK-91] Unit tests (written first, failing): no saved choice → muted; saved "on" → unmuted; saved "muted" → muted; blocked storage → muted and unmuting still speaks, in `src/audio/narrator.test.ts`
- [ ] T002 [PK-91] Flip the default in `src/audio/narrator.ts` so only a saved "on" starts unmuted (S17 AC1, AC4, AC5)
- [ ] T003 [PK-91] Update `src/ui/Narration.test.tsx` for a muted first render (AC1, AC2, AC6)
- [ ] T004 [PK-91] E2E in `tests/e2e/narration.spec.ts`: fresh load is muted and silent with captions; unmute → reload → speaks (AC1–AC3)
- [ ] T005 [PK-91] Keep the 375 px top-bar test in `tests/e2e/designs.spec.ts` covering both muted and unmuted states
- [ ] T006 [PK-91] Review Checkpoint `docs/reviews/PK-91.md` with 1440 / 375 px screenshots of the first load

Depends on PK-68 and PK-69 (done). PK-45 (release gate) waits for PK-91.
