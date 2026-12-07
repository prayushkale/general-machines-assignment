// The Cuts' Result line and notices for an envelope with no buildable area (DESIGN §8, AC5),
// and the FAR bonus card's citation (PK-87).
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ASSUMPTIONS, RULESETS, evaluate, type Vec2 } from "../domain/index.ts";
import type { OkEvaluation } from "../state/store.ts";
import { CutList } from "./CutList.tsx";

afterEach(cleanup);

function evaluated(plotLocal: Vec2[]): OkEvaluation {
  return evaluate({
    plotLocal,
    frontageEdge: 0,
    roadWidthM: 30,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
  }) as OkEvaluation;
}

function renderCuts(r: OkEvaluation) {
  render(
    <CutList
      evaluation={r}
      lastValid={r}
      noPlot={false}
      onOpenRule={vi.fn()}
      showRemoved
      onToggleRemoved={vi.fn()}
    />,
  );
}

describe("Result line with no buildable area", () => {
  // 12 m × 4 m, W = 30: 4 m depth < 6 + 6 (high) and < 2 + 3 (low), so nothing can be built.
  const shallow: Vec2[] = [
    [0, 0],
    [12, 0],
    [12, 4],
    [0, 4],
  ];

  it("shows 0 m² and says why, not the floor-area cap and street height", () => {
    renderCuts(evaluated(shallow));
    const result = screen.getByRole("status", { name: "Result" });
    expect(within(result).getByText("0 m²")).toBeTruthy();
    expect(result.textContent).toContain("Setbacks leave no buildable area");
    expect(result.textContent).not.toContain("at the street");
  });

  it("shows the alert in its own notice style, not the out-of-date stripe", () => {
    renderCuts(evaluated(shallow));
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Setbacks leave no buildable area");
    expect(alert.className).toMatch(/noAreaBanner/);
    expect(alert.className).not.toMatch(/staleBanner/);
  });
});

describe("Result line with buildable area", () => {
  it("still reads the floor-area cap and the street height (Ratchadamri-size square)", () => {
    const square: Vec2[] = [
      [-40, -40],
      [40, -40],
      [40, 40],
      [-40, 40],
    ];
    renderCuts(evaluated(square));
    const result = screen.getByRole("status", { name: "Result" });
    expect(result.textContent).toContain("of floor allowed");
    expect(result.textContent).toContain("at the street");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("FAR bonus card citation (PK-87)", () => {
  it("names Plan 2556 ข้อ 57, the clause with the +20 % cap, not ข้อ 51", () => {
    const square: Vec2[] = [
      [-40, -40],
      [40, -40],
      [40, 40],
      [-40, 40],
    ];
    renderCuts(evaluated(square));
    const card = screen.getByRole("button", { name: /^FAR bonus/ });
    expect(card.textContent).toContain("+20 %");
    expect(card.textContent).toContain("Plan 2556 ข้อ 57");
    expect(card.textContent).not.toContain("ข้อ 51");
  });
});

describe("states before any result (DESIGN §8 Cut List row)", () => {
  const props = { onOpenRule: vi.fn(), showRemoved: true, onToggleRemoved: vi.fn() };

  it("no plot: 5 ghost rows and 'Draw a plot to see what the law allows', not a loading skeleton (Stage 8 defect D4)", () => {
    const { container } = render(<CutList evaluation={null} lastValid={null} noPlot {...props} />);
    expect(screen.getByText("Draw a plot to see what the law allows")).toBeTruthy();
    expect(container.querySelectorAll("[class*=ghost]")).toHaveLength(5);
    expect(container.querySelector("[aria-busy=true]")).toBeNull();
  });

  it("a good plot waiting for its road width asks for the road, not to fix the plot (Stage 8 defect D1)", () => {
    render(
      <CutList
        evaluation={{
          status: "invalid",
          issues: [{ code: "ROAD_WIDTH_MISSING", message: "Enter the road's right-of-way width" }],
        }}
        lastValid={null}
        noPlot={false}
        {...props}
      />,
    );
    expect(screen.getByText("Set the road width to see its limits")).toBeTruthy();
    expect(screen.queryByText("Fix the plot to see its limits")).toBeNull();
  });

  it("a plot waiting only for the zone map says so, not to set the road (Stage 9 A4)", () => {
    render(
      <CutList
        evaluation={{
          status: "invalid",
          issues: [{ code: "ZONE_READING", message: "Reading the zone map for this plot" }],
        }}
        lastValid={null}
        noPlot={false}
        {...props}
      />,
    );
    expect(screen.getByText("Reading the zone to see its limits…")).toBeTruthy();
    expect(screen.queryByText("Set the road width to see its limits")).toBeNull();
  });
});

describe("changed-cut flash (DESIGN §9: 160 ms, 'This rule just changed the answer')", () => {
  const SQUARE_80: Vec2[] = [
    [-40, -40],
    [40, -40],
    [40, 40],
    [-40, 40],
  ];
  const at = (roadWidthM: number) =>
    evaluate({
      plotLocal: SQUARE_80,
      frontageEdge: 3,
      roadWidthM,
      zone: RULESETS["พ.5"],
      zoneIsWhatIf: false,
      nearStation: false,
      buildingType: "hotel-retail",
      assumptions: DEFAULT_ASSUMPTIONS,
    }) as OkEvaluation;
  const props = { noPlot: false, onOpenRule: vi.fn(), showRemoved: true, onToggleRemoved: vi.fn() };
  const rowNamed = (name: string) =>
    within(screen.getByRole("list", { name: "The cuts" }))
      .getByText(name)
      .closest("button") as HTMLButtonElement;

  it("flashes only the rows whose value changed, never on the first result", () => {
    const r30 = at(30);
    const { rerender } = render(<CutList evaluation={r30} lastValid={r30} {...props} />);
    expect(document.querySelectorAll("[data-flash]")).toHaveLength(0);

    const r12 = at(12);
    rerender(<CutList evaluation={r12} lastValid={r12} {...props} />);
    const floor = r12.limits.find((r) => r.key === "floor-area");
    // 30 → 12 m: the floor-area cap, height and open space change; the 6 m setback does not.
    const setback = r12.limits.find((r) => r.key === "setback");
    expect(rowNamed(floor?.label ?? "").dataset["flash"]).toBeTruthy();
    expect(rowNamed(setback?.label ?? "").dataset["flash"]).toBeUndefined();
  });

  it("restarts the flash when the same row changes on the next result too", () => {
    // Back to back, the attribute stays on the row, so its value alternates (a new animation).
    const r30 = at(30);
    const { rerender } = render(<CutList evaluation={r30} lastValid={r30} {...props} />);
    const r12 = at(12);
    rerender(<CutList evaluation={r12} lastValid={r12} {...props} />);
    const label = r12.limits.find((r) => r.key === "floor-area")?.label ?? "";
    const first = rowNamed(label).dataset["flash"];
    const r30b = at(30);
    rerender(<CutList evaluation={r30b} lastValid={r30b} {...props} />);
    const second = rowNamed(label).dataset["flash"];
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);
  });
});

// PK-49: the out-of-date Cut List keeps WCAG AA contrast. DESIGN §8 asks only for the stripe band;
// fading the rows to 60 % put --ink-2 text at about 2.9:1. jsdom does not apply CSS modules, so
// this reads the stylesheet itself; tests/e2e/cutlist-stale.spec.ts checks the rendered opacity.
describe("out-of-date Cut List (PK-49)", () => {
  it("does not fade any part of the stale Cut List", () => {
    const css = readFileSync("src/ui/Rail.module.css", "utf8");
    expect(css).toContain(".staleBanner"); // the stripe band stays
    // Every rule naming a stale class (the band included, so `.staleBanner ~ .cuts` is caught).
    const staleRules = [...css.matchAll(/([^{}]*\.stale[^{}]*)\{([^}]*)\}/g)];
    expect(staleRules.length).toBeGreaterThan(0);
    for (const [, selector = "", body] of staleRules) {
      const rule = `rule "${selector.trim()}"`;
      expect(body, rule).not.toMatch(/\bopacity\s*:/);
      expect(body, rule).not.toMatch(/\bfilter\s*:/);
    }
  });
});

describe("polite live region on Result line (T084, CHK031)", () => {
  it("marks the Result line aria-live='polite' and aria-atomic='true'", () => {
    renderCuts(
      evaluated([
        [-40, -40],
        [40, -40],
        [40, 40],
        [-40, 40],
      ]),
    );
    const status = screen.getByRole("status", { name: "Result" });
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.getAttribute("aria-atomic")).toBe("true");
  });
});

describe("PK-104 hover / focus on a cut row", () => {
  const r = evaluated([
    [0, 0],
    [80, 0],
    [80, 80],
    [0, 80],
  ]);

  function renderHover() {
    const onHoverCut = vi.fn();
    render(
      <CutList
        evaluation={r}
        lastValid={r}
        noPlot={false}
        onOpenRule={vi.fn()}
        showRemoved
        onToggleRemoved={vi.fn()}
        onHoverCut={onHoverCut}
      />,
    );
    const rowFor = (key: string) => {
      const el = document.querySelector<HTMLButtonElement>(`[data-cut="${key}"]`);
      if (!el) throw new Error(`no row ${key}`);
      return el;
    };
    return { onHoverCut, rowFor };
  }

  it("AC1: hovering a geometric row emits its key and the row", () => {
    const { onHoverCut, rowFor } = renderHover();
    for (const key of ["setback", "height-plane", "floor-area", "open-space"]) {
      const row = rowFor(key);
      fireEvent.mouseEnter(row);
      expect(onHoverCut).toHaveBeenLastCalledWith(key, row);
      fireEvent.mouseLeave(row);
      expect(onHoverCut).toHaveBeenLastCalledWith(null, null);
    }
  });

  it("AC1: keyboard focus emits the key; blur clears it", () => {
    const { onHoverCut, rowFor } = renderHover();
    const row = rowFor("height-plane");
    fireEvent.focus(row);
    expect(onHoverCut).toHaveBeenLastCalledWith("height-plane", row);
    fireEvent.blur(row);
    expect(onHoverCut).toHaveBeenLastCalledWith(null, null);
  });

  it("leaving a hovered row hands back to the keyboard-focused row", () => {
    const { onHoverCut, rowFor } = renderHover();
    const focused = rowFor("setback");
    fireEvent.focus(focused);
    const hovered = rowFor("height-plane");
    fireEvent.mouseEnter(hovered);
    expect(onHoverCut).toHaveBeenLastCalledWith("height-plane", hovered);
    fireEvent.mouseLeave(hovered);
    expect(onHoverCut).toHaveBeenLastCalledWith("setback", focused);
    // Hovering a row with no face still wins over focus while the pointer is on it (AC4).
    fireEvent.mouseEnter(rowFor("building-class"));
    expect(onHoverCut).toHaveBeenLastCalledWith(null, null);
  });

  it("AC4: non-geometric rows emit no cut (no leader)", () => {
    const { onHoverCut, rowFor } = renderHover();
    for (const key of ["road-frontage", "building-class"]) {
      fireEvent.mouseEnter(rowFor(key));
      expect(onHoverCut).toHaveBeenLastCalledWith(null, null);
    }
  });
});
