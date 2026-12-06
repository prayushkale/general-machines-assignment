// Story 1 UI: Plot card, The Cuts list, Rule drawer, assumptions line (DESIGN §7.2, §7.3, §7.6).
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createAppStore, type AppStore } from "../state/store.ts";
import { App } from "./App.tsx";
import { CutList } from "./CutList.tsx";

afterEach(cleanup);

/** Store whose frames run synchronously inside act(), so UI updates are immediate. */
function syncStore(): AppStore {
  return createAppStore((cb) => {
    cb();
  });
}

function renderApp(store = syncStore()) {
  render(<App store={store} />);
  return store;
}

const cuts = () => screen.getByRole("list", { name: "The cuts" });
const rowButton = (name: RegExp) => within(cuts()).getByRole("button", { name });

describe("Plot card (DESIGN §7.2)", () => {
  it("shows the Ratchadamri area in m² and rai-ngan-wah (FR-004)", () => {
    renderApp();
    const card = screen.getByRole("region", { name: "Plot" });
    expect(card.textContent).toContain("6,400 m²");
    expect(card.textContent).toContain("4 rai 0 ngan 0 wah");
    expect(card.textContent).toContain("พ.5");
  });

  it("steps the road width in whole metres with the − and + buttons", () => {
    const store = renderApp();
    const minus = screen.getByRole("button", { name: "Narrower road" });
    act(() => {
      fireEvent.click(minus);
    });
    expect(store.getState().scenario.roadWidthM).toBe(29);
    expect(screen.getByRole("region", { name: "Plot" }).textContent).toContain("29 m");
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Wider road" }));
    });
    expect(store.getState().scenario.roadWidthM).toBe(30);
  });

  it("offers the six building types and the station question as radios", () => {
    renderApp();
    expect(
      screen.getAllByRole("radio", {
        name: /Office over retail|Residential condominium|Hotel with retail below|Retail and leisure|Mixed use|Recommend one/,
      }),
    ).toHaveLength(6);
    expect(screen.getByRole("radio", { name: "Hotel with retail below" })).toHaveProperty(
      "checked",
      true,
    );
    expect(screen.getByRole("group", { name: "Rail station within 500 m" })).toBeTruthy();
  });
});

describe("The Cuts (DESIGN §7.3)", () => {
  it("lists every limit for Ratchadamri with its value (US1-3)", () => {
    renderApp();
    const text = cuts().textContent;
    expect(text).toContain("64,000 m²");
    expect(text).toContain("1,920 m²");
    expect(text).toContain("960 m²");
    expect(text).toContain("6 m");
    expect(text).toContain("72 m");
  });

  it("tags the floor-area cap as Governs and shows the result line", () => {
    renderApp();
    expect(within(rowButton(/Floor-area cap/)).getByText("Governs")).toBeTruthy();
    const result = screen.getByRole("status", { name: "Result" });
    expect(result.textContent).toContain("64,000 m²");
    expect(result.textContent).toContain("72 m at the street");
  });

  it("at a 12 m road the cap reads 30,000 m², Governs, citing MR 33 ข้อ 2 (US1-3)", () => {
    const store = renderApp();
    act(() => {
      store.getState().setRoadWidth(12);
    });
    const row = rowButton(/Floor-area cap/);
    expect(row.textContent).toContain("30,000 m²");
    expect(row.textContent).toContain("Governs");
    expect(row.textContent).toContain("MR 33 ข้อ 2");
  });

  it("shows the FAR bonus as a To settle row", () => {
    renderApp();
    expect(rowButton(/FAR bonus/).textContent).toContain("To settle");
  });

  it("shows skeleton rows while there is no result yet (Loading)", () => {
    render(<CutList evaluation={null} lastValid={null} onOpenRule={() => undefined} />);
    expect(screen.getByRole("list", { name: "The cuts" }).getAttribute("aria-busy")).toBe("true");
  });

  it("marks the last valid result Out of date when the input is invalid", () => {
    const store = renderApp();
    act(() => {
      store.getState().setRoadWidth(null);
    });
    expect(screen.getByText("Out of date: fix the plot to update")).toBeTruthy();
    expect(screen.getByText("Enter the road's right-of-way width")).toBeTruthy();
    expect(cuts().textContent).toContain("64,000 m²");
  });
});

describe("Rule drawer (DESIGN §7.6, US1-4)", () => {
  it("opens from a row with meaning, clause, Thai sentence and source page link", () => {
    renderApp();
    const opener = rowButton(/Setback/);
    act(() => {
      fireEvent.click(opener);
    });
    const drawer = screen.getByRole("dialog", { name: /Setback/ });
    expect(drawer.textContent).toContain("What this means");
    expect(drawer.textContent).toContain("MR 33 ข้อ 4");
    const thai = drawer.querySelector('[lang="th"]');
    expect(thai?.textContent).toContain("6.00 เมตร");
    const link = within(drawer).getByRole("link", { name: /Open source document, page 2/ });
    expect(link.getAttribute("href")).toBe("/sources/mr33-2535-consolidated-asa.pdf#page=2");
  });

  it("shows each Thai sentence verbatim, without doubling a quote mark the source opens with", () => {
    renderApp();
    act(() => {
      fireEvent.click(rowButton(/Floor-area cap/));
    });
    const drawer = screen.getByRole("dialog", { name: /Floor-area cap/ });
    const quotes = [...drawer.querySelectorAll('blockquote[lang="th"]')].map((q) => q.textContent);
    // Plan 2556 ข้อ 4 itself opens with a quoted term: “อัตราส่วน…” หมายความว่า …
    expect(quotes).toContain(
      "“อัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดิน” หมายความว่า อัตราส่วนพื้นที่อาคารรวมทุกชั้นของอาคารทุกหลังต่อพื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร",
    );
    for (const q of quotes) expect(q).not.toMatch(/^““/);
  });

  it("closes on Escape and returns focus to the row that opened it", () => {
    renderApp();
    const opener = rowButton(/Height plane/);
    opener.focus();
    act(() => {
      fireEvent.click(opener);
    });
    const drawer = screen.getByRole("dialog");
    expect(drawer.contains(document.activeElement)).toBe(true);
    act(() => {
      fireEvent.keyDown(drawer, { key: "Escape" });
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(rowButton(/Height plane/));
  });

  it("keeps Tab focus inside the drawer", () => {
    renderApp();
    act(() => {
      fireEvent.click(rowButton(/FAR bonus/));
    });
    const drawer = screen.getByRole("dialog");
    const focusables = drawer.querySelectorAll<HTMLElement>("a[href], button");
    const last = focusables[focusables.length - 1];
    last?.focus();
    act(() => {
      fireEvent.keyDown(drawer, { key: "Tab" });
    });
    expect(document.activeElement).toBe(focusables[0]);
  });
});

describe("Assumptions and disclaimer (FR-052, FR-053)", () => {
  it("always shows the assumptions list", () => {
    renderApp();
    const list = screen.getByRole("list", { name: "Assumptions" });
    for (const item of [
      "Plan 2556 in force",
      "strictest rule wins",
      "FAR bonus off",
      "parking counts as floor area",
      "one road only",
      "site assumed cleared",
      "road assumed straight",
      "neighbour openings assumed on all sides",
    ]) {
      expect(list.textContent).toContain(item);
    }
  });

  it("always shows the disclaimer", () => {
    renderApp();
    expect(screen.getByRole("contentinfo").textContent).toContain("Concept feasibility only");
  });
});
