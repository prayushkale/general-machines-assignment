// Assumptions editor (DESIGN §7.3 "editable defaults ▸", US3-5): each field shows its range;
// out-of-range values are rejected in place and never reach the store.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createAppStore, type AppStore } from "../state/store.ts";
import { AssumptionsLine } from "./AssumptionsLine.tsx";

afterEach(cleanup);

function setup(): AppStore {
  const store = createAppStore((cb) => {
    cb();
  });
  render(<AssumptionsLine store={store} />);
  fireEvent.click(screen.getByRole("button", { name: "Edit assumptions" }));
  return store;
}

const drawer = () => within(screen.getByRole("dialog", { name: "Edit assumptions" }));
const field = (label: string) =>
  drawer().getByRole<HTMLInputElement>("spinbutton", { name: label });
const type = (label: string, value: string) => {
  fireEvent.change(field(label), { target: { value } });
};

describe("assumptions editor", () => {
  it("shows every editable number with its current value and range", () => {
    setup();
    expect(field("Efficiency (net ÷ gross)").value).toBe("75");
    expect(drawer().getByText("40–95 %")).toBeTruthy();
    expect(field("Average condo unit").value).toBe("45");
    expect(field("Hotel floor-to-floor height").value).toBe("3.2");
    expect(field("Basement parking levels").value).toBe("2");
    expect(drawer().getByText("0–4")).toBeTruthy();
  });

  it("applies an in-range value at once", () => {
    const store = setup();
    type("Efficiency (net ÷ gross)", "60");
    expect(store.getState().scenario.assumptions.efficiency).toBe(0.6);
    type("Hotel floor-to-floor height", "3.6");
    expect(store.getState().scenario.assumptions.f2f?.hotel).toBe(3.6);
  });

  it("rejects an out-of-range value in place with the allowed range", () => {
    const store = setup();
    type("Efficiency (net ÷ gross)", "0");
    const input = field("Efficiency (net ÷ gross)");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const message = document.getElementById(
      input.getAttribute("aria-describedby")?.split(" ").at(-1) ?? "",
    );
    expect(message?.textContent).toBe("Efficiency (net ÷ gross) must be 40–95 %");
    expect(store.getState().scenario.assumptions).toEqual({});
    // The typed value stays, so it can be corrected.
    expect(input.value).toBe("0");
    type("Efficiency (net ÷ gross)", "80");
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(store.getState().scenario.assumptions.efficiency).toBe(0.8);
  });

  it("rejects an empty field and a fraction of a whole-number field", () => {
    const store = setup();
    type("Average condo unit", "");
    expect(field("Average condo unit").getAttribute("aria-invalid")).toBe("true");
    type("Retail podium floors", "1.5");
    expect(drawer().getByText("Retail podium floors must be a whole number, 0–6")).toBeTruthy();
    expect(store.getState().scenario.assumptions).toEqual({});
  });

  it("splits mixed use: residential takes what retail and office leave", () => {
    const store = setup();
    expect(drawer().getByText("Residential: 40 %")).toBeTruthy();
    type("Mixed use: retail share", "30");
    expect(store.getState().scenario.assumptions.mixedSplit).toEqual({
      retail: 30,
      office: 40,
      residential: 30,
    });
    expect(drawer().getByText("Residential: 30 %")).toBeTruthy();
    type("Mixed use: office share", "80");
    expect(
      drawer().getByText("The mixed-use split must be whole numbers adding up to 100 %"),
    ).toBeTruthy();
    expect(store.getState().scenario.assumptions.mixedSplit?.office).toBe(40);
  });

  it("resets to the defaults", () => {
    const store = setup();
    type("Average hotel room", "60");
    fireEvent.click(drawer().getByRole("button", { name: "Reset to defaults" }));
    expect(store.getState().scenario.assumptions).toEqual({});
    expect(field("Average hotel room").value).toBe("40");
  });

  it("closes with Escape and returns focus to the opener", () => {
    setup();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Edit assumptions" }));
  });

  it("the always-visible list shows the current values", () => {
    const store = setup();
    type("Average condo unit", "60");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.getByRole("list", { name: "Assumptions" }).textContent).toContain(
      "condo unit 60 m²",
    );
    expect(store.getState().scenario.assumptions.condoUnitM2).toBe(60);
  });
});
