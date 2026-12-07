// G9 (SC-009): every limit row cites at least one clause, and every citation resolves to an
// archived source PDF page. Node-only test: it reads the archived files from disk.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS, RULES, RULESETS, SOURCES, evaluate } from "../index.ts";
import type { BuildingType, Citation, Vec2 } from "../index.ts";

const sha256 = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

function checkCitation(c: Citation): void {
  const doc = SOURCES[c.source];
  expect(doc, `unknown source ${c.source}`).toBeDefined();
  expect(
    Number.isInteger(c.page) && c.page >= 1 && c.page <= doc.pages,
    `${c.source} p.${String(c.page)}`,
  ).toBe(true);
  expect(c.clause.trim()).not.toBe("");
  expect(c.thai.trim(), `${c.source} ${c.clause} needs the Thai sentence`).not.toBe("");
  expect(c.english.trim()).not.toBe("");
}

describe("SOURCES registry mirrors docs/research/domain/SOURCES.md 03–07 and 10", () => {
  it("has the seven primary-law documents", () => {
    expect(Object.keys(SOURCES).sort()).toEqual(
      [
        "bca-2522",
        "bkk-plan-2556",
        "bma-2544",
        "mr33",
        "mr55",
        "monre-eia-2566",
        "monre-eia-2568",
      ].sort(),
    );
  });

  it.each(Object.values(SOURCES))("$id: archived PDF exists with the recorded sha256", (doc) => {
    expect(existsSync(doc.archivePath), doc.archivePath).toBe(true);
    expect(sha256(doc.archivePath)).toBe(doc.archiveSha256);
  });

  it.each(Object.values(SOURCES))("$id: the copy the app serves is byte-identical", (doc) => {
    const served = `public${doc.servedPath}`;
    expect(existsSync(served), served).toBe(true);
    expect(sha256(served)).toBe(doc.archiveSha256);
  });
});

describe("every rule is cited data (Constitution I)", () => {
  it.each(Object.values(RULES))("rule $id has ≥ 1 resolvable citation", (rule) => {
    expect(rule.citations.length).toBeGreaterThan(0);
    rule.citations.forEach(checkCitation);
  });

  it.each(Object.values(RULESETS))(
    "zone $code has ≥ 1 resolvable citation for every rule and use test",
    (zone) => {
      expect(zone.citations.length).toBeGreaterThan(0);
      [
        ...zone.citations,
        ...zone.farCitations,
        ...zone.osrCitations,
        ...zone.permeableCitations,
        ...zone.useTests.map((t) => t.citation),
      ].forEach(checkCitation);
    },
  );
});

describe("G9: every LimitRow citation resolves", () => {
  const square: Vec2[] = [
    [-40, -40],
    [40, -40],
    [40, 40],
    [-40, 40],
  ];
  const types: BuildingType[] = [
    "office-retail",
    "condo",
    "hotel-retail",
    "retail-leisure",
    "mixed",
  ];
  const cases = Object.values(RULESETS).flatMap((zone) =>
    types.flatMap((buildingType) =>
      [8, 12, 30].map((roadWidthM) => ({ zone, buildingType, roadWidthM })),
    ),
  );

  it.each(cases)(
    "$zone.code $buildingType on a $roadWidthM m road",
    ({ zone, buildingType, roadWidthM }) => {
      const result = evaluate({
        plotLocal: square,
        frontageEdge: 0,
        roadWidthM,
        zone,
        zoneIsWhatIf: false,
        nearStation: false,
        buildingType,
        assumptions: DEFAULT_ASSUMPTIONS,
      });
      if (result.status !== "ok") throw new Error("expected ok");
      expect(result.limits.length).toBeGreaterThan(0);
      for (const row of result.limits) {
        expect(row.citations.length, `${row.key} has no citation`).toBeGreaterThan(0);
        row.citations.forEach(checkCitation);
      }
    },
  );
});

// PK-87: the +20 % cap the FAR bonus card quotes is Plan 2556 ข้อ 57 (p. 79); ข้อ 51 only lists
// the kinds of bonus, so it may follow but must not lead.
describe("FAR bonus row cites the +20 % cap first (PK-87)", () => {
  it("cites Plan 2556 ข้อ 57, page 79, first and ข้อ 51 second", () => {
    const result = evaluate({
      plotLocal: [
        [-40, -40],
        [40, -40],
        [40, 40],
        [-40, 40],
      ],
      frontageEdge: 0,
      roadWidthM: 30,
      zone: RULESETS["พ.5"],
      zoneIsWhatIf: false,
      nearStation: false,
      buildingType: "hotel-retail",
      assumptions: DEFAULT_ASSUMPTIONS,
    });
    if (result.status !== "ok") throw new Error("expected ok");
    const row = result.limits.find((r) => r.key === "far-bonus");
    const [first, second] = row?.citations ?? [];
    expect(first).toMatchObject({ source: "bkk-plan-2556", clause: "ข้อ 57", page: 79 });
    expect(second).toMatchObject({ source: "bkk-plan-2556", clause: "ข้อ 51" });
  });
});

// PK-86: the Road and frontage card quotes the MR 33 ข้อ 2 paragraph that applies. Over
// 30,000 m² of floor area that is para 2 (road ≥ 18 m); otherwise para 1 (road ≥ 10 m).
describe("Road and frontage row follows the floor-area cap (PK-86)", () => {
  const roadRow = (roadWidthM: number, half = 40) => {
    const result = evaluate({
      plotLocal: [
        [-half, -half],
        [half, -half],
        [half, half],
        [-half, half],
      ],
      frontageEdge: 0,
      roadWidthM,
      zone: RULESETS["พ.5"],
      zoneIsWhatIf: false,
      nearStation: false,
      buildingType: "hotel-retail",
      assumptions: DEFAULT_ASSUMPTIONS,
    });
    if (result.status !== "ok") throw new Error("expected ok");
    const cap = result.limits.find((r) => r.key === "floor-area");
    const row = result.limits.find((r) => r.key === "road-frontage");
    if (!cap || !row) throw new Error("missing row");
    return { cap: cap.permitted, row };
  };

  it("a 30 m road (cap 64,000 m²) needs a road ≥ 18 m and cites ข้อ 2 para 2 first", () => {
    const { cap, row } = roadRow(30);
    expect(cap).toBe(64_000);
    expect(row.permitted).toBe("Road ≥ 18 m, frontage ≥ 12 m");
    expect(row.citations[0]).toMatchObject({ source: "mr33", clause: "ข้อ 2 para 2" });
    expect(row.pass).toBe(true);
  });

  it("a 12 m road (cap 30,000 m²) needs a road ≥ 10 m and cites ข้อ 2 para 1 first", () => {
    const { cap, row } = roadRow(12);
    expect(cap).toBe(30_000);
    expect(row.permitted).toBe("Road ≥ 10 m, frontage ≥ 12 m");
    expect(row.citations[0]).toMatchObject({ source: "mr33", clause: "ข้อ 2 para 1" });
    expect(row.pass).toBe(true);
  });

  it("a 30 m road on a small plot (cap 16,000 m²) still needs only ≥ 10 m, para 1", () => {
    // The cap decides, not the road: a wide road alone does not bring in the 18 m rule.
    const { cap, row } = roadRow(30, 20);
    expect(cap).toBe(16_000);
    expect(row.permitted).toBe("Road ≥ 10 m, frontage ≥ 12 m");
    expect(row.citations[0]).toMatchObject({ source: "mr33", clause: "ข้อ 2 para 1" });
  });
});
