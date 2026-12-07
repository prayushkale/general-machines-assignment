// T052–T053: the Checklist drawer and the dock verdict bar (DESIGN §7.5, §7.6, §8 Checklist drawer
// row; Story 4 AC1, AC4, AC5, AC6).
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_ASSUMPTIONS,
  EXPORT_VERDICT_WORD,
  RULESETS,
  evaluate,
  type ChecklistItem,
  type Design,
  type Vec2,
} from "../domain/index.ts";
import type { OkEvaluation } from "../state/store.ts";
import { CLAUSES, clauseIdFor } from "../data/sources/clauses.ts";
import { buildChecklist } from "../domain/checklist/checklist.ts";
import { ChecklistDrawer } from "./ChecklistDrawer.tsx";
import { DesignDock } from "./DesignDock.tsx";
import { VerdictBar } from "./VerdictBar.tsx";
import { VERDICT_WORD } from "./verdicts.ts";

afterEach(cleanup);

const SQUARE_80: Vec2[] = [
  [-40, -40],
  [40, -40],
  [40, 40],
  [-40, 40],
];

function ok(): OkEvaluation {
  const r = evaluate({
    plotLocal: SQUARE_80,
    frontageEdge: 3,
    roadWidthM: 30,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
  });
  if (r.status !== "ok") throw new Error("expected ok");
  return r;
}
const evaluation = ok();
const slab = evaluation.designs[0];

/** A real failing design whose reason no measured row shows: an 8 m square fits no floor. */
function noFloorFits(): Design {
  const r = evaluate({
    plotLocal: [
      [-4, -4],
      [4, -4],
      [4, 4],
      [-4, 4],
    ],
    frontageEdge: 0,
    roadWidthM: 8,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "condo",
    assumptions: DEFAULT_ASSUMPTIONS,
  });
  if (r.status !== "ok") throw new Error("expected ok");
  return r.designs[0];
}

/** The slab with its parking row turned into a Fail, to exercise the Fail group. */
function withFail(d: Design): Design {
  const checklist = d.checklist.map((i): ChecklistItem =>
    i.key === "parking"
      ? {
          ...i,
          verdict: "fail",
          permitted: 72,
          proposed: 70,
          gap: "needs ≥ 72 spaces, have 70 spaces",
        }
      : i,
  );
  return {
    ...d,
    checklist,
    feasible: false,
    failReason: "Needs 72 parking spaces, but only 70 fit.",
  };
}

describe("ChecklistDrawer: default state", () => {
  it("is a dialog named for the design, with focus on Close", () => {
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    const dialog = screen.getByRole("dialog", { name: "Checklist: A Slab" });
    expect(dialog).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
  });

  it("AC4: groups rows Fail → To settle → Pass → On drawings", () => {
    render(<ChecklistDrawer design={withFail(slab)} stale={false} onClose={vi.fn()} />);
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    const groups = headings.filter((h) => /^(Fail|To settle|Pass|On drawings) \(/.test(h));
    expect(groups.map((g) => g.replace(/ \(\d+\)$/, ""))).toEqual([
      "Fail",
      "To settle",
      "Pass",
      "On drawings",
    ]);
  });

  it("AC1: a Fail row shows permitted, proposed, the verdict word and the gap", () => {
    render(<ChecklistDrawer design={withFail(slab)} stale={false} onClose={vi.fn()} />);
    const row = screen.getByRole("row", { name: /^Parking/ });
    expect(row.textContent).toContain("≥ 72 spaces");
    expect(row.textContent).toContain("70 spaces");
    expect(row.textContent).toContain("Fail");
    expect(row.textContent).toContain("needs ≥ 72 spaces, have 70 spaces");
  });

  it("AC1: a To settle row shows both readings", () => {
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    const row = screen.getByRole("row", { name: /^FAR bonus/ });
    const bonus = slab.checklist.find((i) => i.key === "far-bonus");
    for (const reading of bonus?.readings ?? []) expect(row.textContent).toContain(reading);
    expect(row.textContent).toContain("To settle");
  });

  it("PK-89: the Parking row lists its breakdown lines and the readings used", () => {
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    const row = screen.getByRole("row", { name: /^Parking/ });
    const parking = slab.checklist.find((i) => i.key === "parking");
    expect(parking?.breakdown).toHaveLength(3);
    const lines = within(row)
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    expect(lines).toEqual(parking?.breakdown);
    expect(row.textContent).toContain("Provided:");
    expect(row.textContent).toContain(parking?.note ?? "missing note");
  });

  it("AC6: fire, accessibility and energy read On drawings; no row is tagged a known gap", () => {
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    for (const name of [/^Fire safety/, /^Accessibility/, /^Energy code/]) {
      expect(screen.getByRole("row", { name }).textContent).toContain("On drawings");
    }
    expect(screen.queryByText("Known gap")).toBeNull();
  });

  it("PK-84: the EIA row says Report required, with the 80-room threshold and the clause", () => {
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    const eia = screen.getByRole("row", { name: /^Environmental impact/ });
    const rooms = slab.rooms ?? NaN;
    expect(rooms).toBeGreaterThanOrEqual(80);
    expect(eia.textContent).toContain("Report required");
    expect(eia.textContent).not.toContain("To settle");
    expect(eia.textContent).toContain("< 80 rooms");
    expect(eia.textContent).toContain(`${rooms.toLocaleString("en-US")} rooms`);
    expect(within(eia).getByRole("link", { name: /EIA 2566 Annex 4 row 30/ })).toBeTruthy();
    // It sits in the To settle group: the bar's counts and the groups agree.
    const group = screen.getByRole("table", { name: "To settle" });
    expect(within(group).getByRole("row", { name: /^Environmental impact/ })).toBeTruthy();
  });

  it("PK-84: a small hotel's EIA row says Not required, in the Pass group", () => {
    const hotelFloors = slab.floors.filter((f) => f.use === "hotel").slice(0, 2);
    const sized = {
      ...slab,
      rooms: 40,
      heightM: 7,
      floors: hotelFloors.map((f) => ({ ...f, areaM2: 1200 })),
      totalGfaM2: 2400,
    };
    const ctx = {
      plotAreaM2: 6400,
      roadWidthM: 30,
      frontageLengthM: 80,
      zone: RULESETS["พ.5"],
      nearStation: false,
    };
    render(
      <ChecklistDrawer
        design={{ ...sized, checklist: buildChecklist(sized, ctx) }}
        stale={false}
        onClose={vi.fn()}
      />,
    );
    const eia = within(screen.getByRole("table", { name: "Pass" })).getByRole("row", {
      name: /^Environmental impact/,
    });
    expect(eia.textContent).toContain("Not required");
    expect(eia.textContent).toContain("< 80 rooms");
    expect(eia.textContent).toContain("40 rooms");
    expect(eia.textContent).not.toMatch(/✓\s*Pass/);
  });

  it("G9: every row links its clauses to the source page", () => {
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    const links = screen.getAllByRole("link");
    const cited = slab.checklist.reduce((n, i) => n + i.citations.length, 0);
    expect(links.length).toBe(cited);
    for (const a of links) expect(a.getAttribute("href")).toMatch(/^\/sources\/.+#page=\d+$/);
  });

  it("AC4: lists the floor stack with a total row equal to the reported total floor area", () => {
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    const table = screen.getByRole("table", { name: "Floor stack" });
    const rows = within(table).getAllByRole("row");
    // Header + one row per floor + total.
    expect(rows.length).toBe(slab.floors.length + 2);
    const total = rows[rows.length - 1] as HTMLElement;
    expect(total.textContent).toContain("Total");
    expect(total.textContent).toContain(
      `${Math.round(slab.totalGfaM2).toLocaleString("en-US")} m²`,
    );
  });

  it("says the floor rows are rounded and the total is exact", () => {
    // Stage 8 finding: rows rounded one by one add to 64,008 m² under a 64,000 m² total.
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    expect(screen.getByText("Rows rounded to the nearest m²; the total is exact.")).toBeTruthy();
  });

  it("states a failing design's reason at the top", () => {
    render(<ChecklistDrawer design={withFail(slab)} stale={false} onClose={vi.fn()} />);
    expect(screen.getByText("Needs 72 parking spaces, but only 70 fit.")).toBeTruthy();
  });

  it("a failing design with no failing rule shows the Fits row, its reason said once", () => {
    const d = noFloorFits();
    expect(d.feasible).toBe(false);
    render(<ChecklistDrawer design={d} stale={false} onClose={vi.fn()} />);
    const fail = screen.getByRole("table", { name: "Fail" });
    expect(within(fail).getByText("Fits inside the allowed space")).toBeTruthy();
    expect(screen.getAllByText(d.failReason ?? "")).toHaveLength(1);
  });

  it("keeps Tab focus inside the drawer, both ways", () => {
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    const drawer = screen.getByRole("dialog");
    const close = within(drawer).getByRole("button", { name: "Close" });
    const links = within(drawer).getAllByRole("link");
    const last = links[links.length - 1];
    last?.focus();
    act(() => {
      fireEvent.keyDown(drawer, { key: "Tab" });
    });
    expect(document.activeElement).toBe(close);
    act(() => {
      fireEvent.keyDown(drawer, { key: "Tab", shiftKey: true });
    });
    expect(document.activeElement).toBe(last);
  });

  it("Esc closes", () => {
    const onClose = vi.fn();
    render(<ChecklistDrawer design={slab} stale={false} onClose={onClose} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("ChecklistDrawer: error state", () => {
  it("shows the out-of-date stripe when the input is invalid", () => {
    render(<ChecklistDrawer design={slab} stale={true} onClose={vi.fn()} />);
    expect(screen.getByRole("alert").textContent).toContain("Out of date: fix the plot to update");
  });
});

describe("VerdictBar (AC5)", () => {
  const countsOf = (items: readonly ChecklistItem[]) => {
    const c = { pass: 0, fail: 0, "to-settle": 0, "checked-later": 0 };
    for (const i of items) c[i.verdict]++;
    return c;
  };

  it("counts each verdict with a glyph and a word, not colour alone", () => {
    render(<VerdictBar items={slab.checklist} />);
    const c = countsOf(slab.checklist);
    expect(c.fail).toBe(0);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      `${String(c.pass)} pass, 0 fail, ${String(c["to-settle"])} to settle, ${String(c["checked-later"])} on drawings`,
    );
    expect(
      screen.getByText(
        `${String(c.pass)} ✓ · 0 ✕ · ${String(c["to-settle"])} ◐ · ${String(c["checked-later"])} ○`,
      ),
    ).toBeTruthy();
  });

  it("DESIGN §7.5: a failing design leads with its fail count, in words", () => {
    const d = withFail(slab);
    render(<VerdictBar items={d.checklist} />);
    const c = countsOf(d.checklist);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      `${String(c.fail)} fail, ${String(c.pass)} pass, ${String(c["to-settle"])} to settle, ${String(c["checked-later"])} on drawings`,
    );
    expect(
      screen.getByText(
        `✕ ${String(c.fail)} fail · ${String(c.pass)} ✓ · ${String(c["to-settle"])} ◐ · ${String(c["checked-later"])} ○`,
      ),
    ).toBeTruthy();
  });
});

describe("DesignDock: verdict bar and Checklist button", () => {
  it("AC5: every card shows a verdict bar", () => {
    render(
      <DesignDock
        evaluation={evaluation}
        selected="slab"
        onSelect={vi.fn()}
        onOpenChecklist={vi.fn()}
      />,
    );
    for (const letter of ["A", "B", "C"]) {
      const card = screen.getByRole("button", { name: new RegExp(`^${letter} `) });
      // VerdictBar sits in the card's slot strip (outside <button>, WCAG 2.5.3 Label in Name).
      const slot = card.parentElement;
      if (!slot) throw new Error("expected card slot");
      expect(within(slot).getByRole("img", { name: /pass, .* fail/ })).toBeTruthy();
    }
  });

  it("AC5: screen readers hear each card's verdict counts in its name", () => {
    render(<DesignDock evaluation={evaluation} selected="slab" onSelect={vi.fn()} />);
    for (const letter of ["A", "B", "C"]) {
      const card = screen.getByRole("button", { name: new RegExp(`^${letter} `) });
      expect(card.getAttribute("aria-label")).toMatch(/\d+ pass, \d+ fail, \d+ to settle/);
    }
  });

  it("a Checklist button per card reports its design and the opener", () => {
    const onOpen = vi.fn();
    render(
      <DesignDock
        evaluation={evaluation}
        selected="slab"
        onSelect={vi.fn()}
        onOpenChecklist={onOpen}
      />,
    );
    const button = screen.getByRole("button", { name: "Checklist for B Podium + tower" });
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalledWith("podium-tower", button);
  });
});

// PK-48 (Story 12, US7-1): the drawer's Download CSV button exports every design's checklist.
describe("ChecklistDrawer: CSV export", () => {
  let blobs: Blob[] = [];
  let names: string[] = [];
  const revoke = vi.fn();
  beforeEach(() => {
    blobs = [];
    names = [];
    vi.useFakeTimers({ toFake: ["Date", "setTimeout"] });
    vi.setSystemTime(new Date(2026, 11, 7, 10, 30));
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => {
      blobs.push(b as Blob);
      return "blob:checklist";
    });
    revoke.mockClear();
    URL.revokeObjectURL = revoke;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const download = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
    const blob = blobs[0];
    if (!blob) throw new Error("no file was made");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return { blob, bytes, text: new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes) };
  };

  it("downloads one file named after the plot and today's date", async () => {
    render(
      <ChecklistDrawer
        design={slab}
        designs={evaluation.designs}
        place="ratchadamri"
        stale={false}
        onClose={vi.fn()}
      />,
    );
    const { blob } = await download();
    expect(names).toEqual(["checklist-ratchadamri-2026-12-07.csv"]);
    expect(blob.type).toBe("text/csv;charset=utf-8");
    // Safari starts the download after the click returns, so the URL is revoked later.
    expect(revoke).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith("blob:checklist");
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("AC1: one row per rule per design, UTF-8 with a BOM, named by card", async () => {
    render(
      <ChecklistDrawer
        design={slab}
        designs={evaluation.designs}
        place="ratchadamri"
        stale={false}
        onClose={vi.fn()}
      />,
    );
    const { bytes, text } = await download();
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const lines = text
      .replace(/^\uFEFF/, "")
      .split("\r\n")
      .filter(Boolean);
    const rules = evaluation.designs.reduce((n, d) => n + d.checklist.length, 0);
    expect(lines).toHaveLength(1 + rules);
    expect(lines[0]).toMatch(/^Design,Parameter,Verdict,Test,Permitted,Proposed/);
    for (const name of ["A Slab", "B Podium + tower", "C Stepped terraces"]) {
      expect(text).toContain(`\r\n${name},`);
    }
  });

  it("takes the Thai and English clause text from the Sources data", async () => {
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    const { text } = await download();
    const cited = slab.checklist.flatMap((i) => i.citations);
    for (const c of cited) {
      const id = clauseIdFor(c);
      const clause = CLAUSES.find((x) => x.id === id);
      if (!clause) throw new Error(`no Sources entry for ${c.clause}`);
      expect(text).toContain(clause.thai.replace(/"/g, '""'));
      expect(text).toContain(clause.sourceUrl);
    }
  });

  it("without the other designs or a place, exports this design as 'plot'", async () => {
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    const { text } = await download();
    expect(names).toEqual(["checklist-plot-2026-12-07.csv"]);
    expect(text).not.toContain("\r\nB Podium + tower,");
  });

  it("names an out-of-date export so it is never shared as current", async () => {
    render(<ChecklistDrawer design={slab} place="ratchadamri" stale={true} onClose={vi.fn()} />);
    await download();
    expect(names).toEqual(["checklist-ratchadamri-2026-12-07-out-of-date.csv"]);
  });

  it("describes what the button holds to screen readers", () => {
    render(<ChecklistDrawer design={slab} stale={false} onClose={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Download CSV" });
    expect(button.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText(/each clause in Thai and English/).id).toBe(
      button.getAttribute("aria-describedby"),
    );
  });

  it("uses the drawer's verdict words", () => {
    expect(EXPORT_VERDICT_WORD).toEqual(VERDICT_WORD);
  });
});
