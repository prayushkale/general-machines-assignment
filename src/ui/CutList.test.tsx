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
