## 7. Adversarial verdict

Stress test of the chosen stack against the spec and runtime limits. (Inline structured critique; the full `/autoresearch:reason` loop was not run, to save time on the 48 h clock; it can still be run on request.)

| Attack | Risk | Answer / mitigation | Residual |
|---|---|---|---|
| "Three.js inside MapLibre breaks GL state / depth" | Medium | MapLibre sets and resets GL state around `render`; Three must call `renderer.resetState()` before drawing and use the passed matrix; `renderingMode: '3d'` for shared depth. Prove with an e2e screenshot test in the first 3D story | Low |
| "Translucent envelope sorts wrongly against translucent extrusions" | Medium | Neighbours drawn opaque; envelope translucent with depth-write off, drawn after extrusions | Low |
| "Reviewer has no WebGL2" | Low | Catch `GPUInitializationError` → readable message + rules/designs still shown as tables (FR-054) | Low |
| "Reviewer draws a plot outside central Bangkok" | Medium | Rules/envelope/designs work anywhere; zone falls back to override + what-if notice; site notice "surrounding city not loaded here". Option: widen the extract if size allows | Medium (documented gap) |
| "OpenFreeMap or Photon is down during judging" | Medium | Basemap fallback (plain ground + own roads); search failure is inline; presets always work offline from our own CDN | Low |
| "Road widths are wrong" | High | Never presented as fact: preset values cited, others labelled estimates and require confirmation | Low |
| "Estimated building heights mislead" | Medium | Counter of map vs estimate (FR-041); estimates styled differently | Low |
| "Zone data is a second-hand copy" | Medium | Own ingest first; fallback credited with sha256 and the copyright reasoning; spot-checked against known พ.5 sites | Low |
| "Clipper2 TS port has a bug on concave / tiny edges" | Medium | fast-check property tests (inset ⊂ plot, area monotonic, no spikes) over ≥ 20 random plots; small, swappable module | Low |
| "Bundle too big for 5 s first result" | Medium | Measure in Stage 6; code-split; preload site file; budget check in CI | Medium until measured |
| "Integrated graphics < 30 fps with 14k buildings" | Low | MapLibre handles city-scale extrusions routinely; cull to ~600 m radius around the plot if needed | Low |
| "Live update > 0.1 s" | Low | Compute is tiny; update only changed meshes; debounce corner drags | Low |

**Verdict: GO** with the chosen stack. The two items still at Medium are coverage outside the pre-built extent and bundle size; both are measurable early and have stated fallbacks.

