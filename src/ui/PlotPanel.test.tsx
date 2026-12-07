// PK-100 AC2 / AC3 / AC4: the floating Plot panel on the stage. It holds the Plot card, folds to
// a one-line summary pill and turns into a drawing toolbar while corners are placed.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createAppStore, type AppStore } from "../state/store.ts";
import { PlotPanel, plotSummary } from "./PlotPanel.tsx";

afterEach(cleanup);

const noSearch = () => Promise.resolve([]);

function example(): AppStore {
  return createAppStore((cb) => {
    cb();
  }, "ratchadamri");
}

const plot = () => screen.getByRole("region", { name: "Plot" });

describe("plotSummary (PK-100 AC2)", () => {
  it("reads area · zone · road, or asks for the road width", () => {
    expect(plotSummary(6400.4, "พ.5", 30)).toBe("6,400 m² · พ.5 · 30 m road");
    expect(plotSummary(812, "ย.10", null)).toBe("812 m² · ย.10 · road width needed");
    expect(plotSummary(null, null, 12)).toBe("Plot · 12 m road");
  });
});

describe("PlotPanel (PK-100 AC2)", () => {
  it("collapses to a summary pill and expands again", () => {
    const store = example();
    render(<PlotPanel store={store} search={noSearch} />);
    fireEvent.click(within(plot()).getByRole("button", { name: "Collapse plot settings" }));
    expect(screen.queryByRole("region", { name: "Plot" })).toBeNull();
    const pill = screen.getByRole("button", { name: /Edit plot$/ });
    expect(pill.getAttribute("aria-expanded")).toBe("false");
    expect(pill.textContent).toMatch(/m² · พ\.5 · 30 m road/);
    fireEvent.click(pill);
    expect(plot()).toBeTruthy();
    // Focus stays with the panel rather than dropping to the page.
    expect(within(plot()).getByRole("button", { name: "Collapse plot settings" })).toBe(
      document.activeElement,
    );
  });

  it("drawing after folding brings the toolbar back; it folds again afterwards", () => {
    const store = example();
    render(<PlotPanel store={store} search={noSearch} />);
    fireEvent.click(screen.getByRole("button", { name: "Collapse plot settings" }));
    act(() => {
      store.getState().clearPlot();
      store.getState().startDrawing();
    });
    expect(within(plot()).getByRole("group", { name: "Drawing" })).toBeTruthy();
    act(() => {
      store.getState().cancelDrawing();
    });
    expect(screen.queryByRole("group", { name: "Drawing" })).toBeNull();
  });

  it("the pill says what-if when the rules are not the plot's own zone", () => {
    const store = example();
    act(() => {
      store.setState({ zone: { status: "unavailable" }, presetId: null });
    });
    render(<PlotPanel store={store} search={noSearch} />);
    fireEvent.click(screen.getByRole("button", { name: "Collapse plot settings" }));
    expect(screen.getByRole("button", { name: /Edit plot$/ }).textContent).toMatch(
      /· พ\.5 what-if ·/,
    );
  });

  it("shows where the station answer came from (AC4)", () => {
    const store = example();
    render(<PlotPanel store={store} search={noSearch} />);
    const station = within(plot()).getByRole("group", { name: "Rail station within 500 m" });
    expect(
      within(station).getByText("Auto-detected from BMA 500 m station map (BTS Chit Lom)"),
    ).toBeTruthy();
    fireEvent.click(within(station).getByRole("radio", { name: "No" }));
    expect(within(station).getByText("Set by you")).toBeTruthy();
  });
});

describe("drawing toolbar (PK-100 AC3)", () => {
  it("separates Confirm, the Undo / Redo pair and Cancel, and hides the settings", () => {
    const store = example();
    store.getState().clearPlot();
    act(() => {
      store.getState().startDrawing();
    });
    render(<PlotPanel store={store} search={noSearch} />);
    const toolbar = within(plot()).getByRole("group", { name: "Drawing" });
    const t = within(toolbar);
    expect(t.getByRole("button", { name: "Confirm plot" })).toBeTruthy();
    expect(t.getByRole("button", { name: "Cancel" })).toBeTruthy();
    const history = t.getByRole("group", { name: "Plot shape history" });
    expect(
      within(history)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Undo", "Redo"]);
    // Nothing to collapse while drawing, and no settings to scroll past.
    expect(screen.queryByRole("button", { name: "Collapse plot settings" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Building type" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Search a place" })).toBeNull();
    // Corner count and the parallelogram hint.
    act(() => {
      const [a, b, c] = [
        [100.5404, 13.745],
        [100.5412, 13.7449],
        [100.5413, 13.7456],
      ] as const;
      store.getState().addCorner([...a]);
      store.getState().addCorner([...b]);
      store.getState().addCorner([...c]);
    });
    expect(within(plot()).getByText("3 corners")).toBeTruthy();
    expect(within(plot()).getByText(/dashed 4th corner completes a parallelogram/)).toBeTruthy();
  });
});
