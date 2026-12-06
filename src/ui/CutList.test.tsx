// The Cuts' Result line and notices for an envelope with no buildable area (DESIGN §8, AC5).
import { cleanup, render, screen, within } from "@testing-library/react";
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
