// PK-72: Sources drawer (AC2) with labelled translations (AC3), and its two ways in.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLAUSES, TRANSLATION_NOTE, clausesBySource } from "../data/sources/clauses.ts";
import { sourcePageUrl } from "../domain/index.ts";
import { createAppStore, type AppStore } from "../state/store.ts";
import { App } from "./App.tsx";
import { SourcesDrawer } from "./SourcesDrawer.tsx";

// jsdom has no scrollIntoView; stub it per test and restore the prototype afterwards.
const scrollIntoView = vi.fn();
beforeEach(() => {
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  cleanup();
  scrollIntoView.mockClear();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

function syncStore(): AppStore {
  return createAppStore((cb) => {
    cb();
  }, "ratchadamri");
}

const cuts = () => screen.getByRole("list", { name: "The cuts" });
const rowButton = (name: RegExp) => within(cuts()).getByRole("button", { name });

describe("Sources drawer (PK-72 AC2, AC3)", () => {
  it("lists every cited clause under its source document, Thai then English", () => {
    render(<SourcesDrawer onClose={() => undefined} />);
    const drawer = screen.getByRole("dialog", { name: "Sources" });
    expect(within(drawer).getByRole("heading", { name: /Plan 2556/ })).toBeTruthy();
    expect(within(drawer).getByRole("heading", { name: /MR 33/ })).toBeTruthy();
    expect(within(drawer).getByRole("heading", { name: /MR 55/ })).toBeTruthy();
    expect(within(drawer).getByRole("heading", { name: /BMA 2544/ })).toBeTruthy();
    const quotes = within(drawer).getAllByRole("blockquote");
    expect(quotes).toHaveLength(CLAUSES.length);
    for (const q of quotes) expect(q.getAttribute("lang")).toBe("th");
    const first = CLAUSES[0];
    if (!first) throw new Error("no clauses");
    expect(within(drawer).getAllByText(first.english).length).toBeGreaterThan(0);
  });

  it("labels each translation as a machine translation checked against the primer", () => {
    render(<SourcesDrawer onClose={() => undefined} />);
    expect(screen.getAllByText(TRANSLATION_NOTE)).toHaveLength(CLAUSES.length);
  });

  it("links each clause to its page in the archived copy (PK-72, PK-100 AC6)", () => {
    render(<SourcesDrawer onClose={() => undefined} />);
    const shown = clausesBySource().flatMap((g) => g.clauses);
    const archived = screen.getAllByRole<HTMLAnchorElement>("link", {
      name: /Open source document/,
    });
    expect(archived.map((a) => a.getAttribute("href"))).toEqual(
      shown.map((c) => sourcePageUrl(c.source, c.page)),
    );
    for (const a of archived) expect(a.getAttribute("rel")).toContain("noopener");
  });

  it("gives each source document ONE Official copy link, at page 1, in its header (PK-100 AC6)", () => {
    render(<SourcesDrawer onClose={() => undefined} />);
    const groups = clausesBySource();
    const official = screen.getAllByRole<HTMLAnchorElement>("link", { name: /Official copy/ });
    expect(official).toHaveLength(groups.length);
    expect(official.map((a) => a.getAttribute("href"))).toEqual(
      groups.map((g) => sourcePageUrl(g.source.id, 1)),
    );
    for (const a of official) {
      expect(a.getAttribute("rel")).toContain("noopener");
      // In the document's header, never inside a clause.
      expect(a.closest("li")).toBeNull();
      expect(a.closest("header")).not.toBeNull();
    }
  });

  it("opens at a given clause: marks it current and moves focus to it", () => {
    const target = CLAUSES.find((c) => c.id === "mr33Setback");
    if (!target) throw new Error("mr33Setback is missing from clauses.json");
    render(<SourcesDrawer focusId={target.id} onClose={() => undefined} />);
    const current = screen
      .getByRole("dialog", { name: "Sources" })
      .querySelector('[aria-current="true"]');
    expect(current?.id).toBe(`clause-${target.id}`);
    expect(document.activeElement).toBe(current);
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it("closes on Escape", () => {
    const onClose = vi.fn();
    render(<SourcesDrawer onClose={onClose} />);
    act(() => {
      fireEvent.keyDown(document.body, { key: "Escape" });
    });
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("Ways into Sources (PK-72 AC2)", () => {
  it("opens from the Sources button in the top bar and returns focus to it", () => {
    render(<App store={syncStore()} />);
    const button = screen.getByRole("button", { name: "Sources" });
    act(() => {
      fireEvent.click(button);
    });
    expect(screen.getByRole("dialog", { name: "Sources" })).toBeTruthy();
    act(() => {
      fireEvent.click(
        within(screen.getByRole("dialog", { name: "Sources" })).getByRole("button", {
          name: "Close",
        }),
      );
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("also opens from the rail link under The cuts (the way in on phones)", () => {
    render(<App store={syncStore()} />);
    const link = screen.getByRole("button", { name: "Read the Thai sources" });
    act(() => {
      fireEvent.click(link);
    });
    expect(screen.getByRole("dialog", { name: "Sources" })).toBeTruthy();
    act(() => {
      fireEvent.keyDown(document.body, { key: "Escape" });
    });
    expect(document.activeElement).toBe(link);
  });

  it("opens a rule's own clause from the Rule drawer, then returns focus to the cut row", () => {
    render(<App store={syncStore()} />);
    const row = rowButton(/Setback/);
    act(() => {
      fireEvent.click(row);
    });
    const rule = screen.getByRole("dialog");
    const read = within(rule).getAllByRole("button", { name: /Read .* in Sources/ })[0];
    if (!read) throw new Error("no Read in Sources button");
    expect(within(rule).getAllByText(TRANSLATION_NOTE).length).toBeGreaterThan(0);
    act(() => {
      fireEvent.click(read);
    });
    const sources = screen.getByRole("dialog", { name: "Sources" });
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    const current = sources.querySelector('[aria-current="true"]');
    expect(current?.textContent).toContain("MR 33 ข้อ 4");
    act(() => {
      fireEvent.keyDown(document.body, { key: "Escape" });
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(row);
  });
});
