# Reason run summary: stress-test of the Stage 2 stack verdict

- Command: `/autoresearch --domain software --mode convergent --judges 3 Iterations: 3` → orchestrator → archetype `decide-design` → single-pass dispatch to `reason`.
- Date: 2026-12-05 (16:27–17:21 UTC). Linear: PK-31.
- Status: **BOUNDED** (3 of 3 rounds used; convergence target 3 consecutive incumbent wins not reached: 1 → 1 → 1).
- Judge agreement: round 1 3/3, round 2 3/3, round 3 2/3 → 8 of 9 first-place votes went to the round winner (89 %).
- Deliverable: winning section pasted as §7 of `docs/research/tech/TECH_RESEARCH.md` (`final-section7.md` = exact pasted text).

## Deviations from the protocol (stated honestly)
1. Round-1 candidate A was the existing §7 (not a fresh cold-start author), to save one agent.
2. Logs live here, not in `autoresearch/`, because the Stage 2 stage gate allows only `docs/**`.
3. TECH_RESEARCH.md §1/§3.6 changed mid-round 1 (official BMA CityPlan GIS replaced the GitHub Actions zone fetch and became the building source). An Addendum was appended to `brief.md`; the round-1 critic had seen the older text.
4. Rounds 2 and 3 critics started once the judge majority was already decided (before the last judge returned). Two judges' flagged flaws were passed to the round-2/3 critics as probes; one (MR 33 extra-large trigger) was sent to the round-3 critic mid-run.
5. One edit to the winner before pasting: "§4.3's debounce … adds delay" → "a debounce … would add delay" (the debounce lived only in the old §7, so the cross-reference would have dangled).

## Trajectory
| Round | Winner | Votes | Key gain |
|---|---|---|---|
| 1 | Synthesis (AB) | 3/3 | Early proofs + kill criteria; signed-distance plane; results-first load; Cloudflare SPA `200 OK` trap → schema checks; feature-state hiding; GO → **GO with changes** |
| 2 | Synthesis (AB) | 3/3 | Cut at h ≤ 0; per-edge setbacks; two envelope classes; 384 m² hand fixture; ranked ~12 h proof plan with p95 kills |
| 3 | Author-B | 2/3 | Square-ended per-edge setbacks (never lenient at reflex corners; 416 m² unequal fixture); MR 33 class = ≥ 23 m **or** ≥ 10,000 m²; honest Apple M4-only 30 fps claim; 2.5 MB byte kill; ~5 h extra. The synthesis lost on one wrong number (440 m², true 476 m²) |

## Key insights for Stage 3
- Two **false-Pass** risks found in §5 and fixed in §7.1: lenient setbacks at inside corners with unequal offsets, and low-but-extra-large designs escaping the MR 33 6 m setback. Both are must-do before any design is called "Pass".
- 30 fps (SC-006) can only be measured on an Apple M4 here; the submission must say so unless an Intel/AMD laptop is borrowed.
- §7.5 lists amendments to §1/§3.3/§4.3/§5 and items for `/revisit` (spec messages). They are **recommended, not applied**.
- Remaining non-blocking gap flagged by two round-3 judges: §7.4 gives MapLibre + Three.js / Cloudflare / TS 6.0.3 only a one-line "keep" (Three `resetState()`, metre-scale local origin, `promoteId`, current custom-layer matrix name `defaultProjectionData.mainMatrix` vs §3.1's `modelViewProjectionMatrix` — the last two unverified here).
