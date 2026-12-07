// T050 (Story 4): the checklist for every design. Contract G9 (every item cites a clause that
// resolves in SOURCES) and G10 (no item is Pass unless it was evaluated numerically), plus the
// Story 4 acceptance criteria (one verdict per applicable rule, gap text, both readings,
// checked-later rows, Fail → To settle → Pass → On drawings order), and the EIA trigger (PK-84).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluate, type EvaluationInput } from "../evaluate.ts";
import { toLocal } from "../geometry/projection.ts";
import { PA5 } from "../rules/data/pa5.ts";
import { YA10 } from "../rules/data/ya10.ts";
import { SOURCES } from "../rules/sources.ts";
import type { Citation } from "../rules/types.ts";
import { DEFAULT_ASSUMPTIONS } from "../scenario/assumptions.ts";
import type { BuildingType } from "../scenario/scenario.ts";
import type { Design } from "../design/types.ts";
import type { LngLat } from "../types.ts";
import {
  buildChecklist,
  VERDICT_ORDER,
  verdictCounts,
  type ChecklistContext,
  type ChecklistItem,
  type Verdict,
} from "./checklist.ts";

interface PresetJson {
  id: string;
  plot: LngLat[];
  frontageEdge: number;
  roadWidthM: number;
}
// Node-only test: read the bundled preset from disk (the domain may not import app data), plus
// the two illustrative plots that were presets until PK-57 (narrow soi, L-shaped), kept as fixtures.
const readPlots = (path: string) => JSON.parse(readFileSync(path, "utf8")) as PresetJson[];
const PRESETS = [
  ...readPlots("src/data/presets.json"),
  ...readPlots("tests/fixtures/illustrativePlots.json"),
].map((p) => ({ ...p, plotLocal: toLocal(p.plot).local }));
const PRESETS_BY_ID = new Map(PRESETS.map((p) => [p.id, p]));
const preset = (id: string) => {
  const p = PRESETS_BY_ID.get(id);
  if (!p) throw new Error(`no preset ${id}`);
  return p;
};

const TYPES: readonly BuildingType[] = [
  "office-retail",
  "condo",
  "hotel-retail",
  "retail-leisure",
  "mixed",
];

type OkEvaluation = Extract<ReturnType<typeof evaluate>, { status: "ok" }>;
const RUN_CACHE = new Map<string, OkEvaluation>();

function freezeDeep<T>(value: T): T {
  if (
    value !== null &&
    typeof value === "object" &&
    // Populated TypedArrays (EnvelopeMesh buffers) throw on Object.freeze; checklist tests never
    // read or mutate mesh buffers.
    !ArrayBuffer.isView(value) &&
    !Object.isFrozen(value)
  ) {
    Object.freeze(value);
    for (const v of Object.values(value)) freezeDeep(v);
  }
  return value;
}

// Memoized per (preset, road, type, station) so the sweeps and acceptance tests share pure domain
// evaluations instead of re-evaluating identical inputs across the file (PK-97). Results are
// frozen so no test can mutate shared fixtures.
function run(
  id: string,
  roadWidthM: number,
  buildingType: BuildingType,
  nearStation = false,
): OkEvaluation {
  const key = `${id}|${String(roadWidthM)}|${buildingType}|${String(nearStation)}`;
  const cached = RUN_CACHE.get(key);
  if (cached) return cached;
  const p = preset(id);
  const input: EvaluationInput = {
    plotLocal: p.plotLocal,
    frontageEdge: p.frontageEdge,
    roadWidthM,
    zone: PA5,
    zoneIsWhatIf: false,
    nearStation,
    buildingType,
    assumptions: DEFAULT_ASSUMPTIONS,
  };
  const result = evaluate(input);
  if (result.status !== "ok") throw new Error(`${id} ${String(roadWidthM)} m: invalid`);
  freezeDeep(result);
  RUN_CACHE.set(key, result);
  return result;
}

/** The checklist context evaluate() builds for a preset on its own road. */
function ctxOf(id: string): ChecklistContext {
  const p = preset(id);
  const { plot } = run(id, p.roadWidthM, "condo");
  return {
    plotAreaM2: plot.areaM2,
    roadWidthM: p.roadWidthM,
    frontageLengthM: plot.frontageLengthM,
    zone: PA5,
    nearStation: false,
  };
}

const byKey = (d: Design, key: ChecklistItem["key"]) => d.checklist.find((i) => i.key === key);

/** Every preset × its own road, 12 m and 8 m × five building types × three designs. */
const CASES = PRESETS.flatMap((p) =>
  [...new Set([p.roadWidthM, 12, 8])].flatMap((road) =>
    TYPES.map((buildingType) => ({ id: p.id, road, buildingType })),
  ),
);

const holds = (proposed: number, op: string, permitted: number): boolean => {
  const eps = 1e-6;
  if (op === "≤") return proposed <= permitted + eps;
  if (op === "≥") return proposed >= permitted - eps;
  if (op === "<") return proposed < permitted;
  throw new Error(`unknown op ${op}`);
};

function checkCitation(c: Citation): void {
  const doc = SOURCES[c.source];
  expect(doc, `unknown source ${c.source}`).toBeDefined();
  expect(Number.isInteger(c.page) && c.page >= 1 && c.page <= doc.pages).toBe(true);
  expect(c.clause.trim()).not.toBe("");
  expect(c.thai.trim()).not.toBe("");
  expect(c.english.trim()).not.toBe("");
}

describe("every design carries a checklist (FR-034)", () => {
  it.each(CASES)("$id, $road m road, $buildingType", ({ id, road, buildingType }) => {
    const { designs } = run(id, road, buildingType);
    for (const d of designs) {
      const items = d.checklist;
      expect(items.length, d.typology).toBeGreaterThan(0);
      // One row per rule: no key appears twice.
      expect(new Set(items.map((i) => i.key)).size).toBe(items.length);

      for (const item of items) {
        const where = `${d.typology} ${item.key}`;
        // G9: at least one citation, each resolving to an archived source page.
        expect(item.citations.length, where).toBeGreaterThan(0);
        item.citations.forEach(checkCitation);

        // G10: Pass only after a numeric comparison that holds. The one exception is the
        // "fits" Fail, which carries the solver's reason (it is never a Pass).
        if (item.key === "fits") {
          expect(item.verdict, where).toBe("fail");
          expect(item.gap, where).toBe(d.failReason);
          continue;
        }
        if (item.verdict === "pass" || item.verdict === "fail") {
          expect(Number.isFinite(item.permitted), where).toBe(true);
          expect(Number.isFinite(item.proposed), where).toBe(true);
          expect(item.op, where).toBeDefined();
          const ok = holds(item.proposed as number, item.op as string, item.permitted as number);
          expect(ok, where).toBe(item.verdict === "pass");
        }
        if (item.verdict === "fail") expect(item.gap, where).toMatch(/^needs .+, have .+$/);
        // To settle: two readings of the law, or a required report (the EIA, PK-84).
        if (item.verdict === "to-settle" && item.outcome === undefined) {
          expect(item.readings, where).toHaveLength(2);
          item.readings?.forEach((r) => {
            expect(r.trim()).not.toBe("");
          });
        }
        if (item.verdict === "checked-later") expect(item.permitted, where).toBeUndefined();
      }
    }
  });
});

describe("the setback row says what it measures", () => {
  // Stage 8 finding: "≤ 0 m² / 0 m²" next to "6 m from every boundary" read like an error.
  it.each([
    ["ratchadamri", 30],
    ["narrow-soi", 8],
  ] as const)("%s, %i m road", (id, road) => {
    for (const d of run(id, road, "mixed").designs) {
      const setback = d.checklist.find((i) => i.key === "setback");
      expect(setback?.note, d.typology).toContain("floor area outside the setback line");
    }
  });
});

describe("which rules apply to a design", () => {
  it.each(CASES)("$id, $road m road, $buildingType", ({ id, road, buildingType }) => {
    for (const d of run(id, road, buildingType).designs) {
      const keys = d.checklist.map((i) => i.key);
      for (const always of ["setback", "height-plane", "floor-area", "open-space", "permeable"]) {
        expect(keys, `${d.typology} ${always}`).toContain(always);
      }
      if (d.class === "high") {
        expect(keys).toContain("road");
        expect(keys).toContain("frontage");
        expect(keys).not.toContain("low-rise-height");
      } else {
        expect(keys).toContain("low-rise-height");
        expect(keys).not.toContain("road");
      }
      const uses = new Set(d.floors.map((f) => f.use));
      expect(keys.includes("use-hotel")).toBe(uses.has("hotel"));
      expect(keys.includes("use-retail")).toBe(uses.has("retail"));
      expect(keys.includes("use-office")).toBe(uses.has("office"));
      expect(keys.includes("parking")).toBe(d.floors.length > 0);
    }
  });

  it("a failing design that is short of parking, open space or permeable ground shows that Fail", () => {
    for (const { id, road, buildingType } of CASES) {
      for (const d of run(id, road, buildingType).designs) {
        if (d.parking.provided < d.parking.required) {
          expect(byKey(d, "parking")?.verdict).toBe("fail");
        }
        if (d.openSpace.m2 < d.openSpace.requiredM2 - 1e-6) {
          expect(byKey(d, "open-space")?.verdict).toBe("fail");
        }
        if (d.openSpace.permeableM2 < d.openSpace.permeableRequiredM2 - 1e-6) {
          expect(byKey(d, "permeable")?.verdict).toBe("fail");
        }
      }
    }
  });
});

describe("Story 4 acceptance examples", () => {
  // PK-83: the narrow soi Mixed Slab on 8 m used to stop at its first short build; the parking
  // search now climbs to a count that fits, so the example is a plot that truly runs out of room.
  it("AC1: a parking shortfall reads as a Fail with the numeric gap (narrow soi, Retail & leisure, 6 m)", () => {
    const podium = run("narrow-soi", 6, "retail-leisure").designs[1];
    expect(podium.typology).toBe("podium-tower");
    expect(podium.parking.provided).toBeLessThan(podium.parking.required);
    const row = byKey(podium, "parking");
    expect(row?.verdict).toBe("fail");
    expect(row?.gap).toBe(
      `needs ≥ ${String(podium.parking.required)} spaces, have ${String(podium.parking.provided)} spaces`,
    );
  });

  it("AC1: a design over 30,000 m² on a 12 m road fails the MR 33 road test with its gap", () => {
    const { designs, plot } = run("ratchadamri", 30, "office-retail");
    const big = designs[0];
    expect(big.totalGfaM2).toBeGreaterThan(30_000);
    const items = buildChecklist(big, {
      plotAreaM2: plot.areaM2,
      roadWidthM: 12,
      frontageLengthM: plot.frontageLengthM,
      zone: PA5,
      nearStation: false,
    });
    const road = items.find((i) => i.key === "road");
    expect(road?.verdict).toBe("fail");
    expect(road?.gap).toBe("needs road ≥ 18 m, have 12 m");
  });

  it("AC1: a use capped by the ข้อ 22 road test passes and says it was capped", () => {
    const slab = run("ratchadamri", 8, "hotel-retail").designs[0];
    const row = byKey(slab, "use-hotel");
    expect(row?.verdict).toBe("pass");
    expect(row?.proposed).toBeLessThanOrEqual(80);
    expect(row?.note).toMatch(/capped/i);
  });

  it("AC2: a use allowed only by a station within 500 m is Checked later, not Pass", () => {
    // The distance is the user's tick box until Story 5 measures it, so G10 forbids Pass.
    const slab = run("ratchadamri", 10, "hotel-retail", true).designs[0];
    expect(slab.rooms).toBeGreaterThan(80);
    const row = byKey(slab, "use-hotel");
    expect(row?.verdict).toBe("checked-later");
    expect(row?.note).toMatch(/station/i);
  });

  it("AC1: the FAR bonus is To settle with both readings, the stricter applied", () => {
    for (const d of run("ratchadamri", 30, "condo").designs) {
      const row = byKey(d, "far-bonus");
      expect(row?.verdict).toBe("to-settle");
      expect(row?.readings?.[0]).toMatch(/\+20 %/);
      expect(row?.readings?.[1]).toMatch(/10:1/);
      expect(row?.note).toMatch(/stricter/i);
    }
  });

  it("AC6: fire, accessibility and energy are Checked later; no row is a known gap (PK-84)", () => {
    for (const d of run("ratchadamri", 30, "hotel-retail").designs) {
      for (const key of ["fire", "accessibility", "energy"] as const) {
        expect(byKey(d, key)?.verdict, key).toBe("checked-later");
      }
      expect(d.checklist.filter((i) => "knownGap" in i)).toEqual([]);
    }
  });

  it("AC1: a use under its ข้อ 22 threshold with a station ticked is not called capped", () => {
    // With a station within 500 m the generator applies no cap (useCaps), so "Capped" is false.
    const slab = run("ratchadamri", 8, "hotel-retail", true).designs[0];
    const items = buildChecklist(
      { ...slab, rooms: 50 },
      { ...ctxOf("ratchadamri"), roadWidthM: 8, nearStation: true },
    );
    const row = items.find((i) => i.key === "use-hotel");
    expect(row?.verdict).toBe("pass");
    expect(row?.note).not.toMatch(/capped/i);
    expect(row?.note).toMatch(/station/i);
  });

  it("AC2: an empty design (no floors) passes nothing it did not measure", () => {
    const tiny = evaluate({
      plotLocal: [
        [-4, -4],
        [4, -4],
        [4, 4],
        [-4, 4],
      ],
      frontageEdge: 0,
      roadWidthM: 8,
      zone: PA5,
      zoneIsWhatIf: false,
      nearStation: false,
      buildingType: "condo",
      assumptions: DEFAULT_ASSUMPTIONS,
    });
    if (tiny.status !== "ok") throw new Error("invalid");
    for (const d of tiny.designs) {
      expect(d.floors).toHaveLength(0);
      expect(d.feasible).toBe(false);
      const keys = d.checklist.map((i) => i.key);
      expect(keys.some((k) => k.startsWith("use-"))).toBe(false);
      expect(keys).not.toContain("parking");
      expect(keys).not.toContain("eia");
      const fits = byKey(d, "fits");
      expect(fits?.verdict).toBe("fail");
      expect(fits?.gap).toBe(d.failReason);
    }
  });
});

describe("a design that fails always shows a Fail (no all-green failing card)", () => {
  // Review finding: podium designs with "No room is left for offices…" showed 0 Fail.
  const SWEEP = PRESETS.flatMap((p) =>
    [...new Set([p.roadWidthM, 12, 8, 6, 4])].flatMap((road) =>
      TYPES.flatMap((buildingType) =>
        [false, true].map((nearStation) => ({ id: p.id, road, buildingType, nearStation })),
      ),
    ),
  );

  it("!feasible ⇔ at least one Fail; the fits row appears only when nothing else fails", () => {
    let sawFits = false;
    for (const { id, road, buildingType, nearStation } of SWEEP) {
      for (const d of run(id, road, buildingType, nearStation).designs) {
        const where = `${id} ${String(road)} ${buildingType} ${d.typology}`;
        const fails = d.checklist.filter((i) => i.verdict === "fail");
        expect(fails.length > 0, where).toBe(!d.feasible);
        const fits = fails.find((i) => i.key === "fits");
        if (fits) {
          sawFits = true;
          expect(fails, where).toHaveLength(1);
          expect(fits.gap, where).toBe(d.failReason);
        }
      }
    }
    expect(sawFits).toBe(true);
    // Sweeps every preset × road × type × station combination (140 cases; earlier tests share
    // cached results in a full file run). Explicit 30 s timeout prevents flakes under heavy
    // parallel machine load without dropping coverage (PK-97).
  }, 30_000);

  it("the podium case from the review: Ratchadamri, 6 m road, office-retail", () => {
    const podium = run("ratchadamri", 6, "office-retail").designs[1];
    expect(podium.feasible).toBe(false);
    expect(verdictCounts(podium.checklist).fail).toBeGreaterThanOrEqual(1);
  });
});

describe("limits hold exactly at their boundaries", () => {
  const big = () => run("ratchadamri", 30, "office-retail").designs[0];
  const low = () => {
    const d = run("narrow-soi", 8, "condo").designs.find((x) => x.class === "low");
    if (!d) throw new Error("no low-rise design");
    return d;
  };
  const row = (items: ChecklistItem[], key: ChecklistItem["key"]) => {
    const r = items.find((i) => i.key === key);
    if (!r) throw new Error(`no ${key} row`);
    return r;
  };

  it("exactly 30,000 m² (plus float noise) needs only a 10 m road", () => {
    for (const gfa of [30_000, 30_000 + 1e-9]) {
      const items = buildChecklist(
        { ...big(), totalGfaM2: gfa },
        { ...ctxOf("ratchadamri"), roadWidthM: 12 },
      );
      expect(row(items, "road").permitted, String(gfa)).toBe(10);
      expect(row(items, "road").verdict, String(gfa)).toBe("pass");
    }
  });

  it("over 30,000 m²: an 18 m road passes, 17.99 m fails", () => {
    const d = big();
    expect(d.totalGfaM2).toBeGreaterThan(30_000);
    const at = (roadWidthM: number) =>
      row(buildChecklist(d, { ...ctxOf("ratchadamri"), roadWidthM }), "road");
    expect(at(18).verdict).toBe("pass");
    expect(at(17.99).verdict).toBe("fail");
    expect(at(17.99).gap).toBe("needs road ≥ 18 m, have 17.99 m");
  });

  it("low-rise: 22.999 m passes, exactly 23 m fails; the gap never reads as equal", () => {
    const at = (heightM: number) =>
      row(buildChecklist({ ...low(), heightM }, ctxOf("narrow-soi")), "low-rise-height");
    expect(at(22.999).verdict).toBe("pass");
    expect(at(23).verdict).toBe("fail");
    expect(at(23.02).gap).toBe("needs height < 23 m, have 23.02 m");
  });

  it("frontage: the plot's own frontage is the proposed value; 12 m passes, 11.99 m fails", () => {
    const { designs, plot } = run("ratchadamri", 30, "office-retail");
    expect(byKey(designs[0], "frontage")?.proposed).toBe(plot.frontageLengthM);
    const at = (frontageLengthM: number) =>
      row(buildChecklist(designs[0], { ...ctxOf("ratchadamri"), frontageLengthM }), "frontage");
    expect(at(12).verdict).toBe("pass");
    expect(at(11.99).verdict).toBe("fail");
  });
});

describe("ข้อ 22 use tests, every branch", () => {
  const hotel = () => run("ratchadamri", 30, "hotel-retail").designs[0];
  const useRow = (items: ChecklistItem[], key: ChecklistItem["key"]) =>
    items.find((i) => i.key === key);

  it("over 80 rooms on a narrow road with no station fails with the road gap", () => {
    const items = buildChecklist(
      { ...hotel(), rooms: 120 },
      { ...ctxOf("ratchadamri"), roadWidthM: 8 },
    );
    const r = useRow(items, "use-hotel");
    expect(r?.verdict).toBe("fail");
    expect(r?.gap).toBe("needs road ≥ 12 m, have 8 m");
  });

  it("exactly 80 rooms on exactly 12 m passes as under the threshold", () => {
    const items = buildChecklist(
      { ...hotel(), rooms: 80 },
      { ...ctxOf("ratchadamri"), roadWidthM: 12 },
    );
    expect(useRow(items, "use-hotel")?.verdict).toBe("pass");
    expect(useRow(items, "use-hotel")?.op).toBe("≤");
  });

  it("retail over 10,000 m² needs a 16 m road (offices and hotels need 12 m)", () => {
    const d = run("ratchadamri", 30, "retail-leisure").designs[0];
    const retailM2 = d.floors.filter((f) => f.use === "retail").reduce((s, f) => s + f.areaM2, 0);
    expect(retailM2).toBeGreaterThan(10_000);
    const at = (roadWidthM: number) =>
      useRow(buildChecklist(d, { ...ctxOf("ratchadamri"), roadWidthM }), "use-retail");
    expect(at(16)?.verdict).toBe("pass");
    expect(at(15.99)?.verdict).toBe("fail");
    expect(at(15.99)?.gap).toBe("needs road ≥ 16 m, have 15.99 m");
  });

  it("a hotel design without a room count is a data error, not a Pass", () => {
    const noRooms: Design = { ...hotel() };
    delete noRooms.rooms;
    expect(() => buildChecklist(noRooms, ctxOf("ratchadamri"))).toThrow(/rooms/);
  });
});

describe("drawer order and verdict bar counts", () => {
  it("AC4: the drawer order is Fail → To settle → Pass → On drawings, every verdict once", () => {
    expect(VERDICT_ORDER).toEqual(["fail", "to-settle", "pass", "checked-later"]);
    const all: Verdict[] = ["pass", "fail", "to-settle", "checked-later"];
    expect([...VERDICT_ORDER].sort()).toEqual(all.sort());
  });

  it("AC5: counts each verdict, summing to the number of items", () => {
    const { designs } = run("narrow-soi", 6, "retail-leisure");
    for (const d of designs) {
      const c = verdictCounts(d.checklist);
      expect(c.pass + c.fail + c["to-settle"] + c["checked-later"]).toBe(d.checklist.length);
      expect(c["checked-later"]).toBeGreaterThanOrEqual(3);
      expect(c["to-settle"]).toBeGreaterThanOrEqual(1);
    }
    expect(verdictCounts(designs[1].checklist).fail).toBeGreaterThanOrEqual(1);
  });
});

describe("low-rise row says why (US3-2: below 10 m the checklist states why)", () => {
  it("on an 8 m road every design is low-rise because the road is under 10 m", () => {
    for (const type of TYPES) {
      for (const d of run("ratchadamri", 8, type).designs) {
        const r = byKey(d, "low-rise-height");
        expect(r?.note, `${type} ${d.typology}`).toBe(
          "The 8 m road is under 10 m (MR 33 ข้อ 2), so only a low-rise building is allowed: under 23 m and under 10,000 m² of floor area.",
        );
      }
    }
  });

  it("a width just under the limit never reads as the limit (9.99 m road, 11.96 m frontage)", () => {
    const { designs } = run("ratchadamri", 30, "condo");
    const low = {
      ...(designs.find((d) => d.class === "low") ?? designs[0]),
      class: "low" as const,
    };
    const note = (over: Partial<ChecklistContext>) =>
      buildChecklist(low, { ...ctxOf("ratchadamri"), ...over }).find(
        (i) => i.key === "low-rise-height",
      )?.note;
    expect(note({ roadWidthM: 9.99 })).toMatch(/^The 9\.99 m road is under 10 m /);
    expect(note({ roadWidthM: 9.9999 })).toMatch(/^The 9\.9999 m road is under 10 m /);
    expect(note({ frontageLengthM: 11.96 })).toMatch(/^The 11\.96 m frontage is under 12 m /);
  });

  it("a frontage under 12 m is named as the reason", () => {
    const { designs } = run("ratchadamri", 30, "condo");
    const low = designs.find((d) => d.class === "low") ?? designs[0];
    const items = buildChecklist(
      { ...low, class: "low" },
      { ...ctxOf("ratchadamri"), frontageLengthM: 9.5 },
    );
    expect(items.find((i) => i.key === "low-rise-height")?.note).toBe(
      "The 9.5 m frontage is under 12 m (MR 33 ข้อ 2), so only a low-rise building is allowed: under 23 m and under 10,000 m² of floor area.",
    );
  });
});

// PK-89: the parking row shows how the count was reached (per use, the large-building minimum,
// which governs), the provided spaces split into basement and podium, and the readings used.
describe("parking row breakdown (PK-89)", () => {
  /** Ratchadamri B: the podium + tower design, hotel-retail, on its own 30 m road. */
  const ratchadamriB = () => {
    const d = run("ratchadamri", 30, "hotel-retail").designs.find(
      (x) => x.typology === "podium-tower",
    );
    if (!d) throw new Error("no Ratchadamri B");
    return d;
  };
  const parkingRow = (d: Design) => {
    const r = byKey(d, "parking");
    if (!r) throw new Error("no parking row");
    return r;
  };
  const fmt0 = (n: number) => Math.round(n).toLocaleString("en-US");

  it("AC3/AC4: Ratchadamri B names the readings used (whole retail floor, hotel ข้อ 84(2))", () => {
    expect(parkingRow(ratchadamriB()).note).toBe(
      "Readings used: the whole retail floor counts at 1 space per 20 m², and hotel spaces follow ข้อ 84(2).",
    );
  });

  it("the summary carries the solver's own per-use counts, m² and large-building minimum", () => {
    const d = ratchadamriB();
    const retailM2 = d.floors.filter((f) => f.use === "retail").reduce((s, f) => s + f.areaM2, 0);
    expect(d.parking.byUseM2.retail).toBeCloseTo(retailM2, 6);
    expect(d.parking.byUse.retail).toBe(Math.ceil(retailM2 / 20 - 1e-9));
    expect(d.parking.byUse.hotel).toBeGreaterThan(0);
    expect(d.parking.largeBuildingMin).toBe(Math.ceil(d.totalGfaM2 / 120 - 1e-9));
    const sum = Object.values(d.parking.byUse).reduce((s, n) => s + n, 0);
    expect(d.parking.required).toBe(Math.max(sum, d.parking.largeBuildingMin ?? 0));
  });

  it("AC1/AC2: Ratchadamri B shows the per-use sum, the minimum, which governs and the split", () => {
    const d = ratchadamriB();
    const p = d.parking;
    const sum = p.byUse.retail + p.byUse.hotel;
    expect(p.governs).toBe("by-use");
    expect(parkingRow(d).breakdown).toEqual([
      `By use: retail ${fmt0(p.byUse.retail)} (${fmt0(p.byUseM2.retail)} m² ÷ 20) + hotel ${fmt0(p.byUse.hotel)} (${fmt0(d.rooms ?? 0)} rooms) = ${fmt0(sum)}`,
      `Large-building minimum: ${fmt0(p.largeBuildingMin ?? 0)} (${fmt0(d.totalGfaM2)} m² ÷ 120); the per-use total governs`,
      `Provided: ${fmt0(p.basementSpaces)} in the basement + ${fmt0(p.podiumSpaces)} on podium floors = ${fmt0(p.provided)}`,
    ]);
  });

  it("formats the AC's own example exactly (retail 448 + hotel 83 = 531)", () => {
    const d = ratchadamriB();
    const example: Design = {
      ...d,
      rooms: 690,
      parking: {
        ...d.parking,
        required: 531,
        provided: 606,
        basementSpaces: 308,
        podiumSpaces: 298,
        byUse: { residential: 0, hotel: 83, retail: 448, office: 0 },
        byUseM2: { retail: 8_960, office: 0 },
        largeBuildingMin: 500,
        governs: "by-use",
      },
    };
    const row = buildChecklist(example, ctxOf("ratchadamri")).find((i) => i.key === "parking");
    expect(row?.breakdown?.[0]).toBe(
      "By use: retail 448 (8,960 m² ÷ 20) + hotel 83 (690 rooms) = 531",
    );
    expect(row?.breakdown?.[2]).toBe("Provided: 308 in the basement + 298 on podium floors = 606");
  });

  it("says when the large-building minimum governs (Ratchadamri A, the slab)", () => {
    const d = run("ratchadamri", 30, "hotel-retail").designs.find((x) => x.typology === "slab");
    if (!d) throw new Error("no slab");
    expect(d.parking.governs).toBe("large-building");
    expect(parkingRow(d).breakdown?.[1]).toBe(
      `Large-building minimum: ${fmt0(d.parking.largeBuildingMin ?? 0)} (${fmt0(d.totalGfaM2)} m² ÷ 120); it governs over the per-use total`,
    );
  });

  it("names condo units and office m², and keeps the plain note when no reading is open", () => {
    const d = ratchadamriB();
    const office: Design = {
      ...d,
      units: 120,
      parking: {
        ...d.parking,
        byUse: { residential: 120, hotel: 0, retail: 0, office: 50 },
        byUseM2: { retail: 0, office: 3_000 },
        largeBuildingMin: null,
        governs: "by-use",
      },
    };
    const row = buildChecklist(office, ctxOf("ratchadamri")).find((i) => i.key === "parking");
    expect(row?.breakdown?.[0]).toBe(
      "By use: office 50 (3,000 m² ÷ 60) + condo 120 (120 units) = 170",
    );
    expect(row?.breakdown?.[1]).toBe(
      "Not a large building (ข้อ 5(101)), so no 1 per 120 m² minimum",
    );
    expect(row?.note).toBe("Spaces per use, each use rounded up.");
  });

  it("shows enough decimals that the m² divided by the rate rounds up to the count shown", () => {
    const d = ratchadamriB();
    const odd: Design = {
      ...d,
      totalGfaM2: 64_080.2,
      parking: {
        ...d.parking,
        byUse: { residential: 0, hotel: 0, retail: 449, office: 50 },
        byUseM2: { retail: 8_960.3, office: 2_959.8 },
        largeBuildingMin: 535,
        governs: "large-building",
      },
    };
    const row = buildChecklist(odd, ctxOf("ratchadamri")).find((i) => i.key === "parking");
    expect(row?.breakdown?.[0]).toBe(
      "By use: retail 449 (8,960.3 m² ÷ 20) + office 50 (2,960 m² ÷ 60) = 499",
    );
    expect(row?.breakdown?.[1]).toBe(
      "Large-building minimum: 535 (64,080.2 m² ÷ 120); it governs over the per-use total",
    );
  });

  it("when the large-building minimum governs, the note says so (with no reading open)", () => {
    const d = ratchadamriB();
    const condo: Design = {
      ...d,
      units: 100,
      parking: {
        ...d.parking,
        byUse: { residential: 100, hotel: 0, retail: 0, office: 0 },
        byUseM2: { retail: 0, office: 0 },
        largeBuildingMin: 534,
        governs: "large-building",
      },
    };
    const row = buildChecklist(condo, ctxOf("ratchadamri")).find((i) => i.key === "parking");
    expect(row?.note).toBe("The large-building minimum (1 space per 120 m²) governs.");
  });

  it("when the large-building minimum governs, the readings are named for the per-use total", () => {
    const d = run("ratchadamri", 30, "hotel-retail").designs.find((x) => x.typology === "slab");
    if (!d) throw new Error("no slab");
    expect(parkingRow(d).note).toBe(
      "The large-building minimum (1 space per 120 m²) governs. Readings used for the per-use total: the whole retail floor counts at 1 space per 20 m², and hotel spaces follow ข้อ 84(2).",
    );
  });

  it("a hotel-only design names only the hotel reading", () => {
    const d = ratchadamriB();
    const hotelOnly: Design = {
      ...d,
      parking: {
        ...d.parking,
        byUse: { ...d.parking.byUse, retail: 0 },
        byUseM2: { retail: 0, office: 0 },
      },
    };
    const row = buildChecklist(hotelOnly, ctxOf("ratchadamri")).find((i) => i.key === "parking");
    expect(row?.note).toBe("Reading used: hotel spaces follow ข้อ 84(2).");
  });

  it("the To settle parking row keeps both readings and adds the breakdown", () => {
    const d = ratchadamriB();
    const unsettled: Design = {
      ...d,
      parking: { ...d.parking, unsettled: { withoutParkingFloors: d.parking.required - 10 } },
    };
    const row = buildChecklist(unsettled, ctxOf("ratchadamri")).find((i) => i.key === "parking");
    expect(row?.verdict).toBe("to-settle");
    expect(row?.readings).toHaveLength(2);
    expect(row?.breakdown).toHaveLength(3);
    expect(row?.breakdown?.[1]).toMatch(/^Large-building minimum \(parking floors counted\): /);
    expect(row?.note).toBe(
      "The stricter reading applies: the parking count does not settle. Readings used: the whole retail floor counts at 1 space per 20 m², and hotel spaces follow ข้อ 84(2).",
    );
  });
});

// PK-84: the EIA trigger, MoNRE notification 2566 Annex 4 rows 30 (hotel) and 31 (residential),
// and row 27 as replaced by amendment No. 2 of 2568 (high-rise or extra-large retail and office).
describe("EIA row: says when a report is required (PK-84)", () => {
  const eiaOf = (d: Design) => {
    const row = byKey(d, "eia");
    if (!row) throw new Error(`${d.typology}: no EIA row`);
    return row;
  };
  const clauses = (i: ChecklistItem) => i.citations.map((c) => `${c.source} ${c.clause}`);
  const floor = (use: Design["floors"][number]["use"], areaM2: number, level: number) => ({
    level,
    use,
    footprint: [],
    areaM2,
    baseM: level * 3.5,
    topM: (level + 1) * 3.5,
  });
  /** A built design with its floors, total floor area and height replaced. */
  function shaped(
    base: Design,
    floors: Design["floors"],
    heightM: number,
    counts: { rooms?: number; units?: number },
  ): Design {
    const d: Design = {
      ...base,
      floors,
      totalGfaM2: floors.reduce((s, f) => s + f.areaM2, 0),
      heightM,
      ...counts,
    };
    return { ...d, checklist: buildChecklist(d, ctxOf("ratchadamri")) };
  }
  const hotelBase = () => run("ratchadamri", 30, "hotel-retail").designs[0];

  it("Ratchadamri hotel (hundreds of rooms): Report required, rooms against 80, row 30", () => {
    const designs = run("ratchadamri", 30, "hotel-retail").designs;
    for (const d of designs) expect(d.rooms ?? 0).toBeGreaterThanOrEqual(80);
    for (const d of designs) {
      const eia = eiaOf(d);
      expect(eia.verdict).toBe("to-settle");
      expect(eia.outcome).toBe("Report required");
      expect("knownGap" in eia).toBe(false);
      expect([eia.op, eia.permitted, eia.proposed, eia.unit]).toEqual(["<", 80, d.rooms, "rooms"]);
      expect(clauses(eia)).toContain("monre-eia-2566 Annex 4 row 30");
      expect(eia.note).toMatch(/at least 80 rooms/);
      expect(eia.note).toMatch(/building permit/);
      // Floor areas read as whole m²: 64,000 m², never 63,999.9 m² (float noise).
      expect(eia.note).toContain(
        `${Math.round(d.totalGfaM2).toLocaleString("en-US")} m², at least`,
      );
    }
  });

  it("a small hotel (under 80 rooms, under 4,000 m²): Not required, a Pass that holds", () => {
    const d = shaped(
      hotelBase(),
      [floor("retail", 600, 0), floor("hotel", 1200, 1), floor("hotel", 1200, 2)],
      10.5,
      { rooms: 50 },
    );
    const eia = eiaOf(d);
    expect(eia.verdict).toBe("pass");
    expect(eia.outcome).toBe("Not required");
    expect([eia.op, eia.permitted, eia.proposed, eia.unit]).toEqual(["<", 80, 50, "rooms"]);
    expect(eia.note).toMatch(/50 rooms/);
    expect(eia.note).toMatch(/3,000 m²/);
    expect(clauses(eia)).toContain("monre-eia-2566 Annex 4 row 30");
  });

  it("a hotel under 80 rooms but over 4,000 m² (parking counted): Report required on area", () => {
    const d = shaped(
      hotelBase(),
      [floor("parking", 1500, -1), floor("hotel", 1500, 0), floor("hotel", 1500, 1)],
      7,
      { rooms: 60 },
    );
    const eia = eiaOf(d);
    expect(eia.verdict).toBe("to-settle");
    expect(eia.outcome).toBe("Report required");
    expect([eia.op, eia.permitted, eia.proposed, eia.unit]).toEqual(["<", 4000, 4500, "m²"]);
    expect(eia.note).toMatch(/parking included/);
  });

  it("Ratchadamri condo: Report required on units, row 31", () => {
    for (const d of run("ratchadamri", 30, "condo").designs) {
      const eia = eiaOf(d);
      expect(eia.outcome).toBe("Report required");
      expect([eia.op, eia.permitted, eia.proposed, eia.unit]).toEqual(["<", 80, d.units, "units"]);
      expect(clauses(eia)).toContain("monre-eia-2566 Annex 4 row 31");
    }
  });

  it("a small residential building: Not required", () => {
    const d = shaped(
      run("ratchadamri", 30, "condo").designs[0],
      [floor("residential", 1000, 0), floor("residential", 1000, 1)],
      7,
      { units: 30 },
    );
    const eia = eiaOf(d);
    expect(eia.verdict).toBe("pass");
    expect(eia.outcome).toBe("Not required");
    expect([eia.op, eia.permitted, eia.proposed, eia.unit]).toEqual(["<", 80, 30, "units"]);
  });

  it("Ratchadamri office + retail tower: row 27 (2568) applies, Report required on height", () => {
    for (const d of run("ratchadamri", 30, "office-retail").designs) {
      const eia = eiaOf(d);
      expect(eia.verdict).toBe("to-settle");
      expect(eia.outcome).toBe("Report required");
      expect([eia.op, eia.permitted, eia.proposed, eia.unit]).toEqual(["<", 23, d.heightM, "m"]);
      expect(clauses(eia)).toContain("monre-eia-2568 Annex 4 row 27");
      expect(eia.note).toMatch(/office/i);
    }
  });

  it("an area just under a limit never reads as the limit (3,999.6 m² is not '4,000 m², under')", () => {
    const d = shaped(hotelBase(), [floor("hotel", 1999.8, 0), floor("hotel", 1999.8, 1)], 7, {
      rooms: 30,
    });
    const eia = eiaOf(d);
    expect(eia.outcome).toBe("Not required");
    expect(eia.note).toContain("3,999 m², under 4,000 m²");
  });

  it("a low-rise office under 10,000 m²: Not triggered by size", () => {
    const d = shaped(
      run("ratchadamri", 30, "office-retail").designs[0],
      [floor("retail", 2000, 0), floor("office", 2000, 1), floor("office", 2000, 2)],
      10.5,
      {},
    );
    const eia = eiaOf(d);
    expect(eia.verdict).toBe("pass");
    expect(eia.outcome).toBe("Not triggered by size");
    expect([eia.op, eia.permitted, eia.proposed, eia.unit]).toEqual(["<", 23, 10.5, "m"]);
    expect(clauses(eia)).toContain("monre-eia-2568 Annex 4 row 27");
  });

  it("a hotel tower with a small retail podium: row 27 does not add (retail under 10,000 m²)", () => {
    const d = shaped(
      hotelBase(),
      [floor("retail", 2000, 0), ...[1, 2, 3, 4, 5, 6, 7].map((l) => floor("hotel", 1000, l))],
      28,
      { rooms: 50 },
    );
    const eia = eiaOf(d);
    // 9,000 m² in all: over 4,000 m², so row 30 requires the report; row 27 is not cited.
    expect(eia.outcome).toBe("Report required");
    expect(clauses(eia)).not.toContain("monre-eia-2568 Annex 4 row 27");
  });

  it("a high-rise hotel whose retail and office reach 10,000 m²: row 27.4 is cited too", () => {
    const d = shaped(
      hotelBase(),
      [floor("retail", 6000, 0), floor("office", 4000, 1), floor("hotel", 1000, 2)],
      30,
      { rooms: 20 },
    );
    const eia = eiaOf(d);
    expect(eia.outcome).toBe("Report required");
    expect(clauses(eia)).toContain("monre-eia-2568 Annex 4 row 27");
    expect(eia.note).toMatch(/10,000 m²/);
  });

  it("exactly at each limit the report is required (80 rooms, 80 units, 4,000 m², 23 m, 10,000 m²)", () => {
    const at80 = shaped(hotelBase(), [floor("hotel", 1000, 0), floor("hotel", 1000, 1)], 7, {
      rooms: 80,
    });
    expect([eiaOf(at80).outcome, eiaOf(at80).proposed, eiaOf(at80).unit]).toEqual([
      "Report required",
      80,
      "rooms",
    ]);
    const units80 = shaped(
      run("ratchadamri", 30, "condo").designs[0],
      [floor("residential", 1000, 0)],
      3.5,
      { units: 80 },
    );
    expect(eiaOf(units80).outcome).toBe("Report required");
    const area4000 = shaped(hotelBase(), [floor("hotel", 2000, 0), floor("hotel", 2000, 1)], 7, {
      rooms: 79,
    });
    expect([eiaOf(area4000).outcome, eiaOf(area4000).proposed, eiaOf(area4000).unit]).toEqual([
      "Report required",
      4000,
      "m²",
    ]);
    const office = run("ratchadamri", 30, "office-retail").designs[0];
    const at23 = shaped(office, [floor("office", 2000, 0)], 23, {});
    expect([eiaOf(at23).outcome, eiaOf(at23).proposed]).toEqual(["Report required", 23]);
    const mixed10k = shaped(
      hotelBase(),
      [floor("retail", 5000, 0), floor("office", 5000, 1), floor("hotel", 500, 2)],
      10.5,
      { rooms: 10 },
    );
    expect(eiaOf(mixed10k).outcome).toBe("Report required");
    expect(clauses(eiaOf(mixed10k))).toContain("monre-eia-2568 Annex 4 row 27");
  });

  it("a building with both hotel and residential floors lists both rows and the parking note", () => {
    const d = shaped(
      hotelBase(),
      [floor("parking", 2000, -1), floor("hotel", 1000, 0), floor("residential", 1500, 1)],
      7,
      { rooms: 100, units: 20 },
    );
    const eia = eiaOf(d);
    expect(eia.outcome).toBe("Report required");
    expect([eia.proposed, eia.unit]).toEqual([100, "rooms"]);
    expect(clauses(eia)).toEqual(
      expect.arrayContaining(["monre-eia-2566 Annex 4 row 30", "monre-eia-2566 Annex 4 row 31"]),
    );
    expect(eia.note).toMatch(/Residential, row 31: 4,500 m², at least 4,000 m²/);
    expect(eia.note).toMatch(/parking included/);
  });

  it("a parking-only design has no EIA row (no use any row covers)", () => {
    const d = shaped(hotelBase(), [floor("parking", 5400, -1), floor("parking", 5400, 0)], 27, {});
    expect(d.checklist.some((i) => i.key === "eia")).toBe(false);
  });

  it("every design of every preset has one EIA row with an outcome", () => {
    for (const { id, road, buildingType } of CASES) {
      const r = run(id, road, buildingType);
      for (const d of r.designs) {
        if (d.floors.length === 0) continue;
        const rows = d.checklist.filter((i) => i.key === "eia");
        expect(rows, `${id} ${buildingType} ${d.typology}`).toHaveLength(1);
        expect(["Report required", "Not required", "Not triggered by size"]).toContain(
          rows[0]?.outcome,
        );
        expect(rows[0]?.verdict).toBe(
          rows[0]?.outcome === "Report required" ? "to-settle" : "pass",
        );
      }
    }
  });
});

describe("ย.10 checklist: tiered retail tests and FAR bonus (PK-47)", () => {
  const evalYa10 = (roadWidthM: number, buildingType: BuildingType, nearStation = false) => {
    const p = preset("ratchadamri");
    const r = evaluate({
      plotLocal: toLocal(p.plot).local,
      frontageEdge: p.frontageEdge,
      roadWidthM,
      zone: YA10,
      zoneIsWhatIf: true,
      nearStation,
      buildingType,
      assumptions: DEFAULT_ASSUMPTIONS,
    });
    if (r.status !== "ok") throw new Error("expected ok");
    return r;
  };

  it("emits one unique use-retail row and cites ข้อ 17 (5,000 m² on 11 m road, 10,000 m² on 12 m road)", () => {
    const r11 = evalYa10(11, "retail-leisure");
    for (const d of r11.designs) {
      const retailRows = d.checklist.filter((i) => i.key === "use-retail");
      expect(retailRows).toHaveLength(1);
      expect(new Set(d.checklist.map((i) => i.key)).size).toBe(d.checklist.length);
      expect(retailRows[0]?.verdict).toBe("pass");
      expect(retailRows[0]?.permitted).toBe(5_000);
      expect(retailRows[0]?.note).toContain("Capped at 5,000 m² by ข้อ 17");
      expect(retailRows[0]?.citations[0]?.clause).toBe("ข้อ 17 para 2(9)(ก)");
    }

    const r12 = evalYa10(12, "retail-leisure");
    for (const d of r12.designs) {
      const retailRows = d.checklist.filter((i) => i.key === "use-retail");
      expect(retailRows).toHaveLength(1);
      expect(retailRows[0]?.verdict).toBe("pass");
      expect(retailRows[0]?.permitted).toBe(10_000);
      expect(retailRows[0]?.note).toContain("Capped at 10,000 m² by ข้อ 17");
      expect(retailRows[0]?.citations[0]?.clause).toBe("ข้อ 17 para 2(9)(ข)");
    }
  });

  it("notes that FAR 9.6:1 stays within MR 33's 10:1 cap (no conflict, pending approval)", () => {
    const r = evalYa10(30, "condo");
    const bonus = byKey(r.designs[0], "far-bonus");
    expect(bonus?.verdict).toBe("to-settle");
    expect(bonus?.readings?.[0]).toContain("FAR 9.6:1");
    expect(bonus?.readings?.[1]).toContain("stays within the 10:1 cap");
    expect(bonus?.note).toContain("needs approval");
  });

  it("handles every two-tier ย.10 retail branch: station exemption, road failure, and wide road", () => {
    const base = evalYa10(30, "retail-leisure").designs[0];
    const sample = base.floors.find((f) => f.use === "retail");
    if (!sample) throw new Error("expected a retail floor");
    const withRetail = (areaM2: number): Design => ({
      ...base,
      floors: [{ ...sample, level: 0, use: "retail", areaM2 }],
    });
    const check = (areaM2: number, roadWidthM: number, nearStation: boolean) => {
      const items = buildChecklist(withRetail(areaM2), {
        ...ctxOf("ratchadamri"),
        zone: YA10,
        roadWidthM,
        nearStation,
      });
      return items.find((i) => i.key === "use-retail");
    };

    // 11 m road + station: 7,500 m² triggers (ก); 12,000 m² triggers (ข) as checked-later.
    const midStation = check(7_500, 11, true);
    expect(midStation?.verdict).toBe("checked-later");
    expect(midStation?.citations[0]?.clause).toBe("ข้อ 17 para 2(9)(ก)");
    const highStation = check(12_000, 11, true);
    expect(highStation?.verdict).toBe("checked-later");
    expect(highStation?.citations[0]?.clause).toBe("ข้อ 17 para 2(9)(ข)");

    // No station: 7,500 m² fails 11 m road under (ก); 12,000 m² fails 12 m road under (ข).
    const midFail = check(7_500, 11, false);
    expect(midFail?.verdict).toBe("fail");
    expect(midFail?.gap).toBe("needs road ≥ 12 m, have 11 m");
    expect(midFail?.citations[0]?.clause).toBe("ข้อ 17 para 2(9)(ก)");
    const highFail = check(12_000, 12, false);
    expect(highFail?.verdict).toBe("fail");
    expect(highFail?.gap).toBe("needs road ≥ 16 m, have 12 m");
    expect(highFail?.citations[0]?.clause).toBe("ข้อ 17 para 2(9)(ข)");

    // 30 m road: ≤ 5,000 passes (does not apply), 7,500 passes (ก), 12,000 passes (ข).
    const smallWide = check(4_000, 30, false);
    expect(smallWide?.verdict).toBe("pass");
    expect(smallWide?.permitted).toBe(5_000);
    const midWide = check(7_500, 30, false);
    expect(midWide?.verdict).toBe("pass");
    expect(midWide?.permitted).toBe(12);
    expect(midWide?.citations[0]?.clause).toBe("ข้อ 17 para 2(9)(ก)");
    const highWide = check(12_000, 30, false);
    expect(highWide?.verdict).toBe("pass");
    expect(highWide?.permitted).toBe(16);
    expect(highWide?.citations[0]?.clause).toBe("ข้อ 17 para 2(9)(ข)");
  });

  it("cites ข้อ 17 (not ข้อ 22) for capped hotel and office rows in ย.10", () => {
    const hotelRow = byKey(evalYa10(11, "hotel-retail").designs[0], "use-hotel");
    expect(hotelRow?.note).toContain("by ข้อ 17");
    expect(hotelRow?.citations[0]?.clause).toBe("ข้อ 17 para 2(8)");

    const officeRow = byKey(evalYa10(11, "office-retail").designs[0], "use-office");
    expect(officeRow?.note).toContain("by ข้อ 17");
    expect(officeRow?.citations[0]?.clause).toBe("ข้อ 17 para 2(10)");
  });
});
