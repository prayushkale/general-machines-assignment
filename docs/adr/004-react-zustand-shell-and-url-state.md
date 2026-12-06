# ADR-004: React 19 + zustand shell, scenario in the URL, one evaluation per frame

**In plain English:** The panels and forms are built with React, and a tiny shared "store"
(zustand) holds the current scenario so both the panels and the 3D map read and change the same
thing. Every change re-runs the calculation at most once per screen refresh, and the scenario is
written into the link so it can be shared.

- **Status:** Accepted · 2026-12-05 · Linear PK-32 (ratifies the Stage 2 proposal)

## Decision

- React 19.3 for UI; **zustand 5.1 vanilla store** (`createStore` from `zustand/vanilla`) so
  non-React code (MapLibre events and drawing, Three layer) uses `getState/setState/subscribe`,
  and React binds via `useStore` (+ `useShallow` for tuple selectors).
- The store holds **inputs only** (Scenario + UI state). `Evaluation` is derived: a scheduler
  subscribes, coalesces changes with `requestAnimationFrame`, calls `evaluate()` once, memoised on
  a scenario key. If the result is invalid, the last valid one is kept and flagged "out of date".
- URL sync: Scenario ⇄ `#s=<base64url JSON>` validated by a Valibot schema
  (`contracts/scenario-link.md`); written with `history.replaceState` (throttled 500 ms).
- Results first: `main.tsx` evaluates the default preset synchronously and renders the results
  panels; `import("./map")` loads MapLibre/Three (and the in-house drawing) afterwards (SC-007).
- Each panel sits in its own React error boundary (map vs results vs inputs).
- Web Worker only if compute p95 > 50 ms (Stage 2 kill #5).

## Alternatives rejected

| Option | Why not |
|---|---|
| Preact | Smaller, but compat-layer edge cases with libraries; savings small next to MapLibre |
| SolidJS | Fine-grained reactivity solves a problem we don't have; less agent/tool familiarity |
| Redux Toolkit | More ceremony for one scenario object |
| React context only | Map code outside React cannot subscribe cleanly |
| Debounced updates | Adds delay; brief judges "live" (SC-005) |

## Consequences

- (+) One source of truth; share links and undo-free replay are trivial.
- (−) React + zustand ≈ 65 kB gz in the first chunk; acceptable inside the 5 s budget.
