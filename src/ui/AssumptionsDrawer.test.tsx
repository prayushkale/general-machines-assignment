// Assumptions editor (DESIGN §7.3 "editable defaults ▸", US3-5): each field shows its range;
// out-of-range values are rejected in place and never reach the store.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS, type Assumptions } from "../domain/index.ts";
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
/** Types `text` a key at a time, as a person does: "350" is "3", "35", then "350". */
const keys = (label: string, text: string) => {
  for (let i = 1; i <= text.length; i++) type(label, text.slice(0, i));
};
const used = (store: AppStore): Assumptions => ({
  ...DEFAULT_ASSUMPTIONS,
  ...store.getState().scenario.assumptions,
});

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

  // Stage 8 defect D2: a value typed key by key passes through in-range prefixes ("35" on the
  // way to "350"); once the field is rejected, the value from before the edit is used again.
  describe("a rejected value never leaves a half-typed one in use", () => {
    it("a plain field goes back to its value before the edit", () => {
      const store = setup();
      keys("Average condo unit", "350");
      expect(field("Average condo unit").value).toBe("350");
      expect(field("Average condo unit").getAttribute("aria-invalid")).toBe("true");
      expect(used(store).condoUnitM2).toBe(45);
      expect(screen.getByRole("list", { name: "Assumptions" }).textContent).toContain(
        "condo unit 45 m²",
      );
    });

    it("the value before the edit is the last one kept, not the default", () => {
      const store = setup();
      keys("Average condo unit", "60");
      fireEvent.blur(field("Average condo unit"));
      fireEvent.change(field("Average condo unit"), { target: { value: "" } });
      keys("Average condo unit", "350");
      expect(used(store).condoUnitM2).toBe(60);
    });

    it("a floor-to-floor height goes back too", () => {
      const store = setup();
      keys("Hotel floor-to-floor height", "40");
      expect(field("Hotel floor-to-floor height").getAttribute("aria-invalid")).toBe("true");
      expect(used(store).f2f.hotel).toBe(DEFAULT_ASSUMPTIONS.f2f.hotel);
    });

    it("the mixed-use split goes back, and Residential shows the split in use", () => {
      const store = setup();
      keys("Mixed use: retail share", "70");
      expect(
        drawer().getByText("The mixed-use split must be whole numbers adding up to 100 %"),
      ).toBeTruthy();
      expect(used(store).mixedSplit).toEqual({ retail: 20, office: 40, residential: 40 });
      expect(drawer().getByText("Residential: 40 %")).toBeTruthy();
    });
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
