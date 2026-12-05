# ADR-005: Exact sky-plane envelope, per-edge setbacks, and strip-based design typologies

**In plain English:** The allowed space is computed exactly: shrink the plot by each edge's
setback, then cut its top with the tilted "height ≤ 2 × distance to the far side of the road"
plane, which is a flat slope, so a few points describe it perfectly. The three designs are built
by slicing that shrunken plot into bands parallel to the road, which works for any plot shape and
makes "the design fits inside the allowed space" easy to prove.

- **Status:** Accepted · 2026-12-05 · Linear PK-32 (formalises Stage 2 §5 and §7.1; method in `research.md` R7–R8)

## Decision

1. **Local metres**, corners re-ordered counter-clockwise.
2. **Setback inset per edge:** for each edge, `inflatePathsD([edge], offset, JoinType.Miter,
   EndType.Square)` (clipper2-ts), `unionD` the strips, `differenceD` from the plot. Never lenient
   at inside corners; slightly strict at corners. Offsets: 6 m all round (MR 33 ข้อ 4) for the
   high class; BMA ข้อ 50 (road) / ข้อ 54 (3 m neighbours) for the low class.
3. **Sky plane** (BMA ข้อ 49): `h(p) = 2 × (d(p) + W)`, `d` = signed distance to the infinite
   frontage line. Linear → the roof is a plane; triangulate the inset with earcut and lift vertices.
   Low class adds a flat cap (< 23 m) by half-plane cut.
4. **Class before size:** every typology is sized twice (high: 6 m, only if MR 33 road and frontage
   tests pass; low: < 23 m and < 10,000 m²); the larger legal result wins.
5. **Typologies from one primitive**, `strip(P, d0, d1)` (band of the inset at a distance range
   from the road): Slab = one 20 m band; Podium + tower = podium trimmed to the open-space limit
   + a tower band at the back (≤ 40 % plate); Stepped = each floor's band starts where the plane
   allows that floor's top. Heights check at vertices only (plane is linear).
6. **Totals by construction:** a design's total floor area *is* the sum of its floors; parking is
   solved by a bounded fixed-point loop (≤ 8 rounds, take the stricter if it oscillates).
7. **Generate, then verify:** the same `inside(envelope)` check used by the checklist is the
   property-test oracle (G4, G5).

## Alternatives rejected

| Option | Why not |
|---|---|
| Single uniform `inflatePaths` inset | Can't express different offsets per edge (low-rise) |
| Voxel / sampled envelope | Approximate; false Pass risk at edges |
| CSG with `manifold-3d` (WASM) | Exact but heavy for a shape that is already a plane |
| Largest-inscribed-rectangle footprints | Slow and fragile on concave plots |
| Numeric optimiser for designs | Non-deterministic, hard to test and explain |

## Consequences

- (+) Exact heights (72 m street line on the benchmark) and provable containment.
- (+) Works on L-shapes, concave plots and short edges without special cases.
- (−) Designs are simple bands, not architect-grade layouts; the UI labels them "concept massing".
- (−) Corner / two-road planes (MR 55 ข้อ 45–46) would need a second plane: out of scope.
