// "Recommend one" (FR-037, US3-4): evaluate every building type, pick the one with the most legal
// floor area, explain it in one sentence, never in money. Ties (common: several types reach the
// same cap) go to the type that leaves the most floor area for uses after parking (decision,
// user 2026-12-06), then to list order.
import { describe, expect, it } from "vitest";
import {
  BUILDING_TYPE_LABELS,
  DEFAULT_ASSUMPTIONS,
  RULESETS,
  evaluate,
  type EvaluationInput,
  type Vec2,
} from "./index.ts";
import { outcomeOf, pickRecommendation, RECOMMENDABLE, type TypeOutcome } from "./recommend.ts";

const MONEY = /฿|baht|THB|\$|USD|€|price|cost|profit|revenue|return|money|value/i;
/** One sentence: a single full stop, at the end (decimal points do not end a sentence). */
const oneSentence = (s: string) => /\.$/.test(s) && s.split(/\.(?!\d)/).length === 2;

const SQUARE_80: Vec2[] = [
  [-40, -40],
  [40, -40],
  [40, 40],
  [-40, 40],
];
/** 25 m × 40 m: a small plot where the types differ (no shared cap). */
const NARROW: Vec2[] = [
  [-12.5, -20],
  [12.5, -20],
  [12.5, 20],
  [-12.5, 20],
];

const input = (o: Partial<EvaluationInput> = {}): EvaluationInput => ({
  plotLocal: SQUARE_80,
  frontageEdge: 3,
  roadWidthM: 30,
  zone: RULESETS["พ.5"],
  zoneIsWhatIf: false,
  nearStation: false,
  buildingType: "recommend",
  assumptions: DEFAULT_ASSUMPTIONS,
  ...o,
});

const outcome = (type: TypeOutcome["type"], floorAreaM2: number, useAreaM2: number) => ({
  type,
  floorAreaM2,
  useAreaM2,
});

describe("pickRecommendation", () => {
  it("lists the five concrete types in the selector's order", () => {
    expect(RECOMMENDABLE).toEqual([
      "office-retail",
      "condo",
      "hotel-retail",
      "retail-leisure",
      "mixed",
    ]);
  });

  it("picks the type with the most floor area and names the runner-up", () => {
    const r = pickRecommendation([
      outcome("office-retail", 20_000, 17_000),
      outcome("condo", 26_000, 20_000),
      outcome("hotel-retail", 24_000, 22_000),
      outcome("retail-leisure", 18_000, 15_000),
      outcome("mixed", 25_000, 21_000),
    ]);
    expect(r.type).toBe("condo");
    expect(r.floorAreaM2).toBe(26_000);
    expect(r.reason).toBe(
      "Residential condominium allows the most floor area here: 26,000 m², against 25,000 m² for Mixed use.",
    );
  });

  it("breaks a floor-area tie by the floor area left for uses after parking", () => {
    const r = pickRecommendation([
      outcome("office-retail", 64_000, 52_000),
      outcome("condo", 64_000, 50_000),
      outcome("hotel-retail", 63_999.6, 58_400),
      outcome("retail-leisure", 61_000, 60_000),
      outcome("mixed", 64_000, 53_000),
    ]);
    // 63,999.6 is the same cap give or take float noise (within 1 m²).
    expect(r.type).toBe("hotel-retail");
    expect(r.reason).toBe(
      "Hotel with retail below allows the most floor area here (64,000 m², tied with 3 other types) and needs the least parking, leaving 58,400 m² for uses.",
    );
  });

  it("falls back to list order when floor area and parking both tie", () => {
    const r = pickRecommendation(RECOMMENDABLE.map((t) => outcome(t, 9_999, 9_000)));
    expect(r.type).toBe("office-retail");
    expect(r.reason).toBe(
      "Office over retail allows the most floor area here (9,999 m², tied with 4 other types on floor area and parking); it is first in the list.",
    );
  });

  it("says when only one type fits", () => {
    const r = pickRecommendation(
      RECOMMENDABLE.map((t) =>
        outcome(t, t === "retail-leisure" ? 4_000 : 0, t === "retail-leisure" ? 3_500 : 0),
      ),
    );
    expect(r.type).toBe("retail-leisure");
    expect(r.reason).toBe(
      "Retail and leisure is the only type that fits here: 4,000 m² of floor area.",
    );
  });

  it("recommends nothing when no type fits", () => {
    const r = pickRecommendation(RECOMMENDABLE.map((t) => outcome(t, 0, 0)));
    expect(r.type).toBeNull();
    expect(r.reason).toBe("No building type fits on this plot and road.");
  });

  it("every reason is one sentence with no money", () => {
    const cases = [
      RECOMMENDABLE.map((t, i) => outcome(t, 1_000 * (i + 1), 900 * (i + 1))),
      RECOMMENDABLE.map((t) => outcome(t, 30_000, 25_000)),
      RECOMMENDABLE.map((t, i) => outcome(t, 30_000, 20_000 + i)),
      RECOMMENDABLE.map((t) => outcome(t, 0, 0)),
    ];
    for (const c of cases) {
      const { reason } = pickRecommendation(c);
      expect(reason, reason).not.toMatch(MONEY);
      expect(oneSentence(reason), reason).toBe(true);
    }
  });
});

describe('evaluate() with "recommend"', () => {
  const cases: [string, Partial<EvaluationInput>][] = [
    ["Ratchadamri, 30 m", {}],
    ["Ratchadamri, 12 m", { roadWidthM: 12 }],
    ["Ratchadamri, 8 m", { roadWidthM: 8 }],
    ["25 × 40 m, 12 m", { plotLocal: NARROW, roadWidthM: 12 }],
  ];

  it.each(cases)("%s: picks the most legal floor area of the five types", (_, o) => {
    const result = evaluate(input(o));
    if (result.status !== "ok") throw new Error("expected ok");
    const rec = result.recommendation;
    if (!rec) throw new Error("expected a recommendation");

    const outcomes = RECOMMENDABLE.map((type) => {
      const e = evaluate(input({ ...o, buildingType: type }));
      if (e.status !== "ok") throw new Error("expected ok");
      return outcomeOf(type, e);
    });
    expect(rec).toEqual(pickRecommendation(outcomes));
    for (const out of outcomes) expect(rec.floorAreaM2).toBeGreaterThanOrEqual(out.floorAreaM2 - 1);
    expect(rec.reason).not.toMatch(MONEY);
    expect(rec.reason).toContain(BUILDING_TYPE_LABELS[rec.type ?? "mixed"]);
  });

  it("shows the recommended type's own result: its designs, limits and checklists", () => {
    const result = evaluate(input({ roadWidthM: 12 }));
    if (result.status !== "ok" || !result.recommendation?.type) throw new Error("expected a pick");
    const chosen = evaluate(input({ roadWidthM: 12, buildingType: result.recommendation.type }));
    if (chosen.status !== "ok") throw new Error("expected ok");
    expect(result.designs).toEqual(chosen.designs);
    expect(result.limits).toEqual(chosen.limits);
  });

  it("does not recommend retail and leisure at 12 m, where it falls short of the 30,000 m² cap", () => {
    const result = evaluate(input({ roadWidthM: 12 }));
    if (result.status !== "ok") throw new Error("expected ok");
    expect(result.recommendation?.type).not.toBe("retail-leisure");
    expect(result.recommendation?.floorAreaM2).toBeCloseTo(30_000, 0);
  });

  it("gives no recommendation for a single building type", () => {
    const result = evaluate(input({ buildingType: "hotel-retail" }));
    if (result.status !== "ok") throw new Error("expected ok");
    expect(result.recommendation).toBeUndefined();
  });

  it("is invalid, not a recommendation, when the input is invalid", () => {
    expect(evaluate(input({ roadWidthM: null })).status).toBe("invalid");
  });
});
