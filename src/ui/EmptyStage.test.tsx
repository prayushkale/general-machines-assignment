// DESIGN §8 Stage Empty (CHK010): shown when there is no plot.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { createAppStore } from "../state/store.ts";
import { EmptyStage } from "./EmptyStage.tsx";

afterEach(cleanup);

it("on first load asks for corners and offers one Ratchadamri example; it loads (PK-57 AC2)", () => {
  const store = createAppStore((cb) => {
    cb();
  });
  render(<EmptyStage store={store} />);
  expect(screen.getByText("Click the corners of your plot, or try the example.")).toBeTruthy();
  const buttons = screen.getAllByRole("button");
  expect(buttons.map((b) => b.textContent)).toEqual(["Draw a plot", "Try the Ratchadamri example"]);
  fireEvent.click(screen.getByRole("button", { name: "Try the Ratchadamri example" }));
  expect(store.getState().presetId).toBe("ratchadamri");
  expect(store.getState().evaluation?.status).toBe("ok");
  store.getState().clearPlot();
  fireEvent.click(screen.getByRole("button", { name: "Draw a plot" }));
  expect(store.getState().draw.mode).toBe("drawing");
});

it("is the only place first-load actions live: Draw, Example, Find a lot and Search (PK-100 AC1)", () => {
  const store = createAppStore((cb) => {
    cb();
  });
  render(<EmptyStage store={store} search={() => Promise.resolve([])} />);
  const card = screen.getByRole("region", { name: "No plot yet" });
  expect(within(card).getByRole("combobox", { name: "Search a place" })).toBeTruthy();
});
