// DESIGN §8 Stage Empty (CHK010): shown when there is no plot.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { PRESETS } from "../state/presets.ts";
import { createAppStore } from "../state/store.ts";
import { EmptyStage } from "./EmptyStage.tsx";

afterEach(cleanup);

it("asks for corners and offers the 3 presets; a preset loads", () => {
  const store = createAppStore((cb) => {
    cb();
  });
  store.getState().clearPlot();
  render(<EmptyStage store={store} />);
  expect(screen.getByText("Click the corners of your plot. Or start from a preset.")).toBeTruthy();
  const buttons = screen.getAllByRole("button");
  expect(buttons.map((b) => b.textContent)).toEqual([
    "Draw a plot",
    ...PRESETS.map((p) => p.label),
  ]);
  const narrow = PRESETS[1];
  if (!narrow) throw new Error("expected 3 presets");
  fireEvent.click(screen.getByRole("button", { name: narrow.label }));
  expect(store.getState().presetId).toBe(narrow.id);
  store.getState().clearPlot();
  fireEvent.click(screen.getByRole("button", { name: "Draw a plot" }));
  expect(store.getState().draw.mode).toBe("drawing");
});
