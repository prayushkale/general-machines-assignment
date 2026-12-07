// T047: the design dock and Compare table (DESIGN §7.5, §8 Design dock row; Story 3 AC1, AC6, AC7).
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ASSUMPTIONS, RULESETS, evaluate, type Vec2 } from "../domain/index.ts";
import { buildProgress } from "../state/build.ts";
import { createAppStore, type OkEvaluation } from "../state/store.ts";
import { CompareTable } from "./CompareTable.tsx";
import { DesignDock } from "./DesignDock.tsx";
import { fmtHeight } from "./format.ts";
import { glyphPolygons } from "./glyph.ts";

afterEach(cleanup);

const SQUARE_80: Vec2[] = [
  [-40, -40],
  [40, -40],
  [40, 40],
  [-40, 40],
];
const TINY: Vec2[] = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];

function ok(plot: Vec2[], edge: number, road: number): OkEvaluation {
  const r = evaluate({
    plotLocal: plot,
    frontageEdge: edge,
    roadWidthM: road,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
  });
  if (r.status !== "ok") throw new Error("expected ok");
  return r;
}

const ratchadamri = ok(SQUARE_80, 3, 30);

describe("DesignDock: default state", () => {
  it("shows three cards named A Slab, B Podium + tower, C Stepped terraces", () => {
    render(<DesignDock evaluation={ratchadamri} selected="podium-tower" onSelect={vi.fn()} />);
    const cards = screen.getAllByRole("button", { name: /^(A|B|C) / });
    expect(cards.map((c) => c.getAttribute("data-typology"))).toEqual([
      "slab",
      "podium-tower",
      "stepped",
    ]);
    expect(within(cards[0] as HTMLElement).getByText("Slab")).toBeTruthy();
    expect(within(cards[1] as HTMLElement).getByText("Podium + tower")).toBeTruthy();
    expect(within(cards[2] as HTMLElement).getByText("Stepped terraces")).toBeTruthy();
  });

  it("prints floor area, FAR, floors and height from the design", () => {
    render(<DesignDock evaluation={ratchadamri} selected="slab" onSelect={vi.fn()} />);
    const d = ratchadamri.designs[1];
    const card = screen.getByRole("button", { name: /^B / });
    const gfa = Math.round(d.totalGfaM2).toLocaleString("en-US");
    expect(card.textContent).toContain(`${gfa} m² · FAR ${d.farUsed.toFixed(2)}`);
    expect(card.textContent).toContain(`${String(d.floorsAbove)} floors · ${fmtHeight(d.heightM)}`);
  });

  it("draws a mini-axonometric glyph with one polygon per floor above ground", () => {
    render(<DesignDock evaluation={ratchadamri} selected="slab" onSelect={vi.fn()} />);
    const d = ratchadamri.designs[0];
    const svg = screen.getByRole("button", { name: /^A / }).querySelector("svg");
    expect(svg?.querySelectorAll("polygon").length).toBe(
      d.floors.filter((f) => f.level >= 0).reduce((n, f) => n + f.footprint.length, 0),
    );
  });

  it("marks the selected card and reports clicks (AC7)", () => {
    const onSelect = vi.fn();
    render(<DesignDock evaluation={ratchadamri} selected="podium-tower" onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: /^B / }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: /^A / }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: /^C / }));
    expect(onSelect).toHaveBeenCalledWith("stepped");
  });
});

describe("DesignDock: failing, empty and compare", () => {
  it("lists a failing design with its reason, never hides it (AC6), with the all-fail headline", () => {
    const tiny = ok(TINY, 0, 30);
    render(<DesignDock evaluation={tiny} selected="slab" onSelect={vi.fn()} />);
    expect(screen.getAllByRole("button", { name: /^(A|B|C) / })).toHaveLength(3);
    for (const d of tiny.designs)
      expect(screen.getAllByText(d.failReason ?? "?").length).toBeGreaterThan(0);
    expect(screen.getByText("No design fits these rules. Each card says why.")).toBeTruthy();
  });

  it("asks for a plot and road when there is no result yet", () => {
    render(<DesignDock evaluation={null} selected="slab" onSelect={vi.fn()} />);
    expect(screen.getByText("Designs appear once the plot and road are set")).toBeTruthy();
  });

  it("Compare expands a table with the AC1 figures for all three designs", () => {
    render(<DesignDock evaluation={ratchadamri} selected="slab" onSelect={vi.fn()} />);
    const toggle = screen.getByRole("button", { name: /Compare/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const table = screen.getByRole("table");
    const rows = within(table)
      .getAllByRole("rowheader")
      .map((th) => th.textContent);
    expect(rows).toEqual([
      "Result",
      "Total floor area",
      "FAR used",
      "Floors",
      "Height",
      "Units or rooms",
      "Parking required / provided",
      "Parking floor area",
      "Parking levels",
      "Open space",
    ]);
    expect(within(table).getAllByRole("columnheader")).toHaveLength(4);
  });
});

describe("glyph projection", () => {
  it("projects every footprint ring into the view box, lower floors first", () => {
    const d = ratchadamri.designs[1];
    const polys = glyphPolygons(d, 64, 48);
    expect(polys.length).toBeGreaterThan(0);
    for (const p of polys) {
      for (const [x, y] of p.points) {
        expect(x).toBeGreaterThanOrEqual(-0.01);
        expect(x).toBeLessThanOrEqual(64.01);
        expect(y).toBeGreaterThanOrEqual(-0.01);
        expect(y).toBeLessThanOrEqual(48.01);
      }
    }
    const tops = polys.map((p) => p.topM);
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  });
});

describe("store: selecting a design", () => {
  it("setSelectedDesign updates the scenario", () => {
    const store = createAppStore(() => 0, "ratchadamri");
    store.getState().setSelectedDesign("stepped");
    expect(store.getState().scenario.selectedDesign).toBe("stepped");
  });
});

describe("CompareTable values (review I6, I7, T4)", () => {
  const base = ratchadamri.designs[0];
  /** The cell text in `row` for each column. */
  const cells = (row: string) => {
    const th = screen.getByRole("rowheader", { name: row });
    return within(th.closest("tr") as HTMLElement)
      .getAllByRole("cell")
      .map((td) => td.textContent);
  };

  it("shows each figure from the design, in the right cell and order", () => {
    const failing = {
      ...base,
      totalGfaM2: 12_345.6,
      farUsed: 1.929,
      heightM: 22.5,
      floorsAbove: 6,
      basementLevels: 2,
      rooms: 120,
      parking: {
        ...base.parking,
        required: 140,
        provided: 90,
        areaM2: 2_700.4,
        levels: 2,
        podiumLevels: 1,
      },
      openSpace: { ...base.openSpace, m2: 1_600, pctOfPlot: 25 },
      feasible: false,
      failReason: "Needs 140 parking spaces, but only 90 fit.",
    };
    expect(base.units).toBeUndefined(); // a hotel: rooms, no units
    render(<CompareTable designs={[failing, base]} />);
    expect(cells("Result")).toEqual(["Needs 140 parking spaces, but only 90 fit.", "Fits"]);
    expect(cells("Total floor area")[0]).toBe("12,346 m²");
    expect(cells("FAR used")[0]).toBe("1.93");
    expect(cells("Floors")[0]).toBe("6 + 2 basement");
    expect(cells("Height")[0]).toBe("22.5 m");
    expect(cells("Units or rooms")[0]).toBe("120 rooms");
    expect(cells("Parking required / provided")[0]).toBe("140 / 90");
    expect(cells("Parking floor area")[0]).toBe("2,700 m²");
    expect(cells("Parking levels")[0]).toBe("2 basement · 1 above ground");
    expect(cells("Open space")[0]).toBe("1,600 m² (25 %)");
  });

  it("shows a dash, not passing-looking numbers, for a design with nothing built", () => {
    const empty = {
      ...base,
      floors: [],
      floorsAbove: 0,
      basementLevels: 0,
      feasible: false,
      failReason: "No buildable area: the setbacks leave no room to build.",
    };
    render(<CompareTable designs={[empty]} />);
    expect(cells("Result")).toEqual(["No buildable area: the setbacks leave no room to build."]);
    for (const row of ["Total floor area", "Parking required / provided", "Open space"])
      expect(cells(row), row).toEqual(["—"]);
  });
});

describe("CompareTable hierarchy (PK-100 AC7)", () => {
  const base = ratchadamri.designs[0];
  it("marks the most floor area among the designs that fit, not by colour alone", () => {
    const bigger = { ...base, typology: "slab" as const, totalGfaM2: base.totalGfaM2 + 5_000 };
    const failingBiggest = {
      ...base,
      typology: "stepped" as const,
      totalGfaM2: base.totalGfaM2 + 9_000,
      feasible: false,
      failReason: "Fails",
    };
    render(<CompareTable designs={[base, bigger, failingBiggest]} />);
    const th = screen.getByRole("rowheader", { name: "Total floor area" });
    const tds = within(th.closest("tr") as HTMLElement).getAllByRole("cell");
    expect(tds.map((td) => td.hasAttribute("data-best"))).toEqual([false, true, false]);
    // Said in words for screen readers, not only shown by weight.
    expect(tds[1]?.textContent).toMatch(/most/i);
  });
});

describe("DesignDock: a design note (PK-55)", () => {
  it("shows a working design's note on its card and in its name", () => {
    const base = ratchadamri.designs[1];
    const note = "Mostly retail on an 11 m road: the height limit caps the tower.";
    const designs = ratchadamri.designs.map((d) => (d === base ? { ...d, note } : d));
    const evaluation = { ...ratchadamri, designs } as OkEvaluation;
    render(<DesignDock evaluation={evaluation} selected="slab" onSelect={vi.fn()} />);
    const card = screen.getByRole("button", { name: /^B / });
    expect(within(card).getByText(note)).toBeTruthy();
    expect(card.getAttribute("aria-label")).toContain(note);
  });
});

describe("DesignDock: totals count up during the build (PK-67 AC2)", () => {
  afterEach(() => {
    act(() => {
      buildProgress.set({ playing: false, totals: 1 });
    });
  });

  it("shows 0 m² at the start of the count and the real figure at the end; the label never counts", () => {
    const d = ratchadamri.designs.find((x) => x.feasible);
    if (!d) throw new Error("expected a feasible design");
    const full = `${Math.round(d.totalGfaM2).toLocaleString("en-US")} m² · FAR ${d.farUsed.toFixed(2)}`;
    act(() => {
      buildProgress.set({ playing: true, totals: 0 });
    });
    render(<DesignDock evaluation={ratchadamri} selected={d.typology} onSelect={vi.fn()} />);
    const card = document.querySelector(`[data-typology="${d.typology}"]`) as HTMLElement;
    expect(within(card).getByText("0 m² · FAR 0.00")).toBeTruthy();
    // Screen readers hear the final figures, not the count.
    expect(card.getAttribute("aria-label")).toContain(full);
    act(() => {
      buildProgress.set({ playing: false, totals: 1 });
    });
    expect(within(card).getByText(full)).toBeTruthy();
  });
});
