// PK-48 (Story 12, T091, US7-1): the checklist export. One CSV row per rule per design, with
// parameter, permitted, proposed, verdict and clause (Thai + English), UTF-8 with a BOM so Excel
// reads the Thai, and a file name after the plot and the date.
import { describe, expect, it } from "vitest";
import { evaluate } from "../evaluate.ts";
import { PA5 } from "../rules/data/pa5.ts";
import { citationLabel, sourcePageUrl } from "../rules/sources.ts";
import { DEFAULT_ASSUMPTIONS } from "../scenario/assumptions.ts";
import type { Vec2 } from "../types.ts";
import type { ChecklistItem } from "./checklist.ts";
import {
  CSV_HEADER,
  checklistCsv,
  checklistFileName,
  checklistTable,
  toCsv,
  type ExportDesign,
} from "./export.ts";

const SQUARE_80: Vec2[] = [
  [-40, -40],
  [40, -40],
  [40, 40],
  [-40, 40],
];

function designs(): ExportDesign[] {
  const r = evaluate({
    plotLocal: SQUARE_80,
    frontageEdge: 3,
    roadWidthM: 30,
    zone: PA5,
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
  });
  if (r.status !== "ok") throw new Error("expected ok");
  return r.designs.map((d) => ({ name: d.typology, checklist: d.checklist }));
}

/** A minimal RFC 4180 reader, to check toCsv's output round-trips. */
function parseCsv(text: string): string[][] {
  const body = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body.charAt(i);
    if (quoted) {
      if (ch === '"' && body.charAt(i + 1) === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" && body.charAt(i + 1) === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i++;
    } else cell += ch;
  }
  return rows;
}

const col = (name: (typeof CSV_HEADER)[number]) => CSV_HEADER.indexOf(name);

describe("checklistTable: one row per rule per design (AC1)", () => {
  const all = designs();
  const table = checklistTable(all);
  const [header, ...rows] = table;

  it("has a header naming parameter, permitted, proposed, verdict and the clause in both languages", () => {
    expect(header).toEqual([...CSV_HEADER]);
    for (const name of [
      "Design",
      "Parameter",
      "Permitted",
      "Proposed",
      "Verdict",
      "Clause",
      "Clause (Thai)",
      "Clause (English)",
    ] as const) {
      expect(CSV_HEADER).toContain(name);
    }
  });

  it("lists every checklist item of every design, in order, once", () => {
    const expected = all.flatMap((d) => d.checklist.map((i) => [d.name, i.label]));
    expect(rows.map((r) => [r[col("Design")], r[col("Parameter")]])).toEqual(expected);
    expect(rows.every((r) => r.length === CSV_HEADER.length)).toBe(true);
  });

  it("writes the verdict as the drawer's word", () => {
    const words = new Set(rows.map((r) => r[col("Verdict")]));
    for (const w of words) expect(["Pass", "Fail", "To settle", "On drawings"]).toContain(w);
  });

  it("writes measured rows as plain numbers with the test and unit", () => {
    const d = all[0];
    if (!d) throw new Error("no design");
    const i = d.checklist.findIndex((x) => x.permitted !== undefined && x.proposed !== undefined);
    const item = d.checklist[i];
    const row = rows[i];
    if (!item || !row || item.permitted === undefined || item.proposed === undefined) {
      throw new Error("expected a measured row");
    }
    expect(row[col("Test")]).toBe(item.op);
    expect(Number(row[col("Permitted")])).toBeCloseTo(item.permitted, 2);
    expect(Number(row[col("Proposed")])).toBeCloseTo(item.proposed, 1);
    expect(row[col("Unit")]).toBe(item.unit ?? "");
  });

  it("leaves permitted and proposed blank on rows that are not measured", () => {
    const d = all[0];
    if (!d) throw new Error("no design");
    const i = d.checklist.findIndex((x) => x.verdict === "checked-later");
    const row = rows[i];
    if (!row) throw new Error("expected an On drawings row");
    expect(row[col("Permitted")]).toBe("");
    expect(row[col("Proposed")]).toBe("");
  });

  it("carries every citation of the row: label, Thai, English and the source page", () => {
    const d = all[0];
    if (!d) throw new Error("no design");
    d.checklist.forEach((item, i) => {
      const row = rows[i];
      if (!row) throw new Error("missing row");
      expect(row[col("Clause")]).toBe(item.citations.map(citationLabel).join("\n"));
      expect(row[col("Clause (Thai)")]).toBe(item.citations.map((c) => c.thai).join("\n"));
      expect(row[col("Clause (English)")]).toBe(item.citations.map((c) => c.english).join("\n"));
      expect(row[col("Source")]).toBe(
        item.citations.map((c) => sourcePageUrl(c.source, c.page)).join("\n"),
      );
      expect(row[col("Clause (Thai)")]).toMatch(/[฀-๿]/);
    });
  });

  it("takes the clause text from the lookup it is given (the Sources data)", () => {
    const one = all.slice(0, 1);
    const [, first] = checklistTable(one, (c) => ({
      thai: `TH:${c.clause}`,
      english: `EN:${c.clause}`,
      url: "https://example.org/x.pdf#page=1",
    }));
    const item = one[0]?.checklist[0];
    if (!first || !item) throw new Error("missing row");
    expect(first[col("Clause (Thai)")]).toBe(
      item.citations.map((c) => `TH:${c.clause}`).join("\n"),
    );
    expect(first[col("Clause (English)")]).toBe(
      item.citations.map((c) => `EN:${c.clause}`).join("\n"),
    );
    expect(first[col("Source")]).toContain("https://example.org/x.pdf#page=1");
  });

  it("puts the outcome, the gap, both readings, the breakdown and the note in the notes column", () => {
    const item: ChecklistItem = {
      key: "parking",
      label: "Parking",
      verdict: "fail",
      op: "≥",
      permitted: 72,
      proposed: 70,
      unit: "spaces",
      gap: "needs ≥ 72 spaces, have 70 spaces",
      readings: ["Reading one", "Reading two"],
      breakdown: ["By use: retail 4 (80 m² ÷ 20) = 4", "Provided: 70 in the basement"],
      note: "A note",
      outcome: "Report required",
      citations: all[0]?.checklist[0]?.citations ?? ([] as never),
    };
    const [, row] = checklistTable([{ name: "A", checklist: [item] }]);
    const notes = row?.[col("Gap or note")] ?? "";
    expect(notes).toContain("needs ≥ 72 spaces, have 70 spaces");
    expect(notes).toContain("Reading one");
    expect(notes).toContain("Reading two");
    expect(notes).toContain("By use: retail 4 (80 m² ÷ 20) = 4\nProvided: 70 in the basement");
    expect(notes).toContain("A note");
    expect(notes.split("\n")[0]).toBe("Report required");
    expect(row?.[col("Verdict")]).toBe("Fail");
  });

  it("rounds an under-limit proposed value down, so it never reads as the limit", () => {
    const item: ChecklistItem = {
      key: "low-rise-height",
      label: "Height",
      verdict: "pass",
      op: "<",
      permitted: 23,
      proposed: 22.999,
      unit: "m",
      citations: all[0]?.checklist[0]?.citations ?? ([] as never),
    };
    const [, row] = checklistTable([{ name: "A", checklist: [item] }]);
    expect(row?.[col("Proposed")]).toBe("22.99");
  });
});

describe("checklistTable: numbers never read equal on a fail (Stage 9 review)", () => {
  it("widens the decimals when two decimals would show a failing pair as equal", () => {
    const item: ChecklistItem = {
      key: "floor-area",
      label: "FAR",
      verdict: "fail",
      op: "≤",
      permitted: 10,
      proposed: 10.004,
      unit: "",
      citations: designs()[0]?.checklist[0]?.citations ?? ([] as never),
    };
    const [, row] = checklistTable([{ name: "A", checklist: [item] }]);
    expect(row?.[col("Permitted")]).toBe("10");
    expect(row?.[col("Proposed")]).toBe("10.004");
  });
});

describe("toCsv: RFC 4180, UTF-8 BOM for Excel", () => {
  it("starts with a BOM and ends rows with CRLF", () => {
    const csv = toCsv([
      ["a", "b"],
      ["c", "d"],
    ]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toBe("\uFEFFa,b\r\nc,d\r\n");
  });

  it("quotes cells with commas, quotes or line breaks, doubling the quotes", () => {
    expect(toCsv([["x,y", 'say "hi"', "one\ntwo", "plain"]])).toBe(
      '\uFEFF"x,y","say ""hi""","one\ntwo",plain\r\n',
    );
  });

  it("defuses a cell a spreadsheet would read as a formula", () => {
    expect(toCsv([["=1+1", "+a", "@b", "-3"]])).toBe("\uFEFF'=1+1,'+a,'@b,-3\r\n");
    expect(toCsv([["\tx", "\ry", ""]])).toBe("\uFEFF'\tx,\"'\ry\",\r\n");
  });

  it("round-trips through parseCsv, Thai included", () => {
    const table = checklistTable(designs());
    expect(parseCsv(checklistCsv(designs()))).toEqual(table);
  });
});

describe("checklistFileName: after the plot and the date", () => {
  it("names the file after the plot and the ISO date", () => {
    expect(checklistFileName("ratchadamri", "2026-12-07")).toBe(
      "checklist-ratchadamri-2026-12-07.csv",
    );
  });

  it("marks an out-of-date export in its name", () => {
    expect(checklistFileName("ratchadamri", "2026-12-07", true)).toBe(
      "checklist-ratchadamri-2026-12-07-out-of-date.csv",
    );
  });

  it("slugs a road name and falls back to 'plot' when nothing Latin is left", () => {
    expect(checklistFileName("Soi Sukhumvit 11", "2026-12-07")).toBe(
      "checklist-soi-sukhumvit-11-2026-12-07.csv",
    );
    expect(checklistFileName("ถนนราชดำริ", "2026-12-07")).toBe("checklist-plot-2026-12-07.csv");
    expect(checklistFileName("", "2026-12-07")).toBe("checklist-plot-2026-12-07.csv");
  });
});
