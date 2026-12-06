// T047: the design dock and Compare table (DESIGN §7.5, §8 Design dock row; Story 3 AC1, AC6, AC7).
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ASSUMPTIONS, RULESETS, evaluate, type Vec2 } from "../domain/index.ts";
import { createAppStore, type OkEvaluation } from "../state/store.ts";
import { DesignDock } from "./DesignDock.tsx";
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
    expect(card.textContent).toContain(
      `${String(d.floorsAbove)} floors · ${String(Math.round(d.heightM))} m`,
    );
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
    expect(screen.getByText("No design fits these rules. The checklist says why.")).toBeTruthy();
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
      "Total floor area",
      "FAR used",
      "Floors",
      "Height",
      "Units or rooms",
      "Parking required / provided",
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
    const store = createAppStore(() => 0);
    store.getState().setSelectedDesign("stepped");
    expect(store.getState().scenario.selectedDesign).toBe("stepped");
  });
});
