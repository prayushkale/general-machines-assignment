// Story 2 UI: Result line heights, the "Show what the law removes" toggle (DESIGN §2, §7.3),
// the "Setbacks leave no buildable area" error (DESIGN §8, AC5) and the no-WebGL2 stage (AC6).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ASSUMPTIONS, RULESETS, evaluate, type Vec2 } from "../domain/index.ts";
import { createAppStore, type AppStore, type OkEvaluation } from "../state/store.ts";
import { App } from "./App.tsx";
import { CutList } from "./CutList.tsx";

afterEach(cleanup);

function syncStore(): AppStore {
  return createAppStore((cb) => {
    cb();
  });
}

describe("Result line (DESIGN §7.3)", () => {
  it("reads the street-side and back-line heights: 72 m at the street, 208 m at the back", () => {
    render(<App store={syncStore()} />);
    const result = screen.getByRole("status", { name: "Result" });
    expect(result.textContent).toContain("72 m at the street");
    expect(result.textContent).toContain("208 m at the back");
  });
});

describe('"Show what the law removes" toggle (DESIGN §2)', () => {
  it("is on by default and switches the scenario's showRemoved flag", () => {
    const store = syncStore();
    render(<App store={store} />);
    const toggle = screen.getByRole("switch", { name: "Show what the law removes" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    act(() => {
      fireEvent.click(toggle);
    });
    expect(store.getState().scenario.showRemoved).toBe(false);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
  });
});

describe("no buildable area (DESIGN §8, AC5)", () => {
  it('shows "Setbacks leave no buildable area" and keeps the limits', () => {
    const tiny: Vec2[] = [
      [0, 0],
      [12, 0],
      [12, 10],
      [0, 10],
    ];
    const r = evaluate({
      plotLocal: tiny,
      frontageEdge: 0,
      roadWidthM: 30,
      zone: RULESETS["พ.5"],
      zoneIsWhatIf: false,
      nearStation: false,
      buildingType: "hotel-retail",
      assumptions: DEFAULT_ASSUMPTIONS,
    }) as OkEvaluation;
    render(
      <CutList
        evaluation={r}
        lastValid={r}
        onOpenRule={vi.fn()}
        showRemoved
        onToggleRemoved={vi.fn()}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain("Setbacks leave no buildable area");
    expect(screen.getByRole("list", { name: "The cuts" })).toBeTruthy();
  });
});

describe("stage without WebGL2 (AC6)", () => {
  it("says 3D isn't available and the rail keeps working", async () => {
    // jsdom has no WebGL at all, which is exactly the no-WebGL2 case.
    render(<App store={syncStore()} />);
    expect(
      await screen.findByText("3D isn't available in this browser. Results are still shown."),
    ).toBeTruthy();
    expect(screen.getByRole("list", { name: "The cuts" })).toBeTruthy();
  });
});
