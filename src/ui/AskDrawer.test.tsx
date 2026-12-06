// PK-70: "Ask about this plot" (AC2, AC3). Claude is a stand-in; the facts are a real evaluation.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_ASSUMPTIONS,
  RULESETS,
  citationLabel,
  evaluate,
  sourcePageUrl,
  type Vec2,
} from "../domain/index.ts";
import type { OkEvaluation } from "../state/store.ts";
import { buildFacts, citedClauses } from "./aiFacts.ts";
import { aiEnabled, askAi } from "./askApi.ts";
import { AskDrawer } from "./AskDrawer.tsx";
import { DesignDock } from "./DesignDock.tsx";

afterEach(cleanup);

const SQUARE_80: Vec2[] = [
  [-40, -40],
  [40, -40],
  [40, 40],
  [-40, 40],
];

function ok(): OkEvaluation {
  const r = evaluate({
    plotLocal: SQUARE_80,
    frontageEdge: 3,
    roadWidthM: 30,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
  });
  if (r.status !== "ok") throw new Error("expected ok");
  return r;
}
const evaluation = ok();
const farCitation = evaluation.zone.farCitations[0];

describe("buildFacts (AC1: only the current scenario facts and cited clauses)", () => {
  const facts = buildFacts(evaluation);
  const json = JSON.stringify(facts);

  it("carries the plot, zone, limits and all three designs with current numbers", () => {
    expect(facts.plot.areaM2).toBe(Math.round(evaluation.plot.areaM2));
    expect(facts.zone.code).toBe("พ.5");
    expect(facts.limits.length).toBe(evaluation.limits.length);
    expect(facts.designs.map((d) => d.name)).toEqual([
      "A Slab",
      "B Podium + tower",
      "C Stepped terraces",
    ]);
    expect(facts.designs[0]?.totalFloorAreaM2).toBe(Math.round(evaluation.designs[0].totalGfaM2));
  });

  it("rounds checklist areas to whole m², like the dock", () => {
    const areas = facts.designs.flatMap((d) => d.checklist).filter((c) => c.unit === "m²");
    expect(areas.length).toBeGreaterThan(0);
    for (const c of areas)
      if (c.proposed !== undefined) expect(Number.isInteger(c.proposed)).toBe(true);
  });

  it("names each rule's clauses by their label", () => {
    expect(json).toContain(citationLabel(farCitation));
  });

  it("sends no map coordinates or geometry", () => {
    expect(json).not.toMatch(/insetPolygon|footprint|mesh|ccwLocal/);
    expect(json.length).toBeLessThan(16_000);
  });
});

describe("citedClauses", () => {
  it("finds the clauses an answer quotes, once each, in the order they appear", () => {
    const label = citationLabel(farCitation);
    const found = citedClauses(`Floor area is capped by ${label}, see ${label}.`, evaluation);
    expect(found.map(citationLabel)).toEqual([label]);
  });

  it("finds nothing in an answer that cites nothing", () => {
    expect(citedClauses("No idea.", evaluation)).toEqual([]);
  });
});

describe("askApi", () => {
  it("aiEnabled is true only when the Worker says so", async () => {
    const yes = vi.fn(() => Promise.resolve(Response.json({ enabled: true })));
    expect(await aiEnabled(yes)).toBe(true);
    expect(yes).toHaveBeenCalledWith("/api/ai", expect.anything());
    expect(await aiEnabled(() => Promise.resolve(Response.json({ enabled: false })))).toBe(false);
    // Plain Vite dev server: no Worker, the path is the app's HTML or a 404.
    expect(await aiEnabled(() => Promise.resolve(new Response("<!doctype html>")))).toBe(false);
    expect(await aiEnabled(() => Promise.resolve(new Response("", { status: 404 })))).toBe(false);
    expect(await aiEnabled(() => Promise.reject(new Error("offline")))).toBe(false);
  });

  it("askAi posts the question and facts and returns the answer", async () => {
    const f = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() =>
      Promise.resolve(Response.json({ answer: "Seven." })),
    );
    const facts = buildFacts(evaluation);
    expect(await askAi("FAR?", facts, f)).toEqual({ ok: true, answer: "Seven." });
    const init = f.mock.calls[0]?.[1];
    expect(init?.method).toBe("POST");
    expect(typeof init?.body).toBe("string");
    expect(JSON.parse(init?.body as string)).toEqual({ question: "FAR?", facts });
  });

  it("askAi explains a rate limit and other failures in plain words", async () => {
    const facts = buildFacts(evaluation);
    const limited = await askAi("q", facts, () =>
      Promise.resolve(Response.json({ error: "x" }, { status: 429 })),
    );
    expect(limited.ok).toBe(false);
    expect(!limited.ok && limited.error).toMatch(/wait a minute/i);
    const down = await askAi("q", facts, () => Promise.reject(new Error("offline")));
    expect(down.ok).toBe(false);
  });
});

describe("Ask drawer (AC2)", () => {
  it("is a dialog that focuses the question box", () => {
    render(<AskDrawer evaluation={evaluation} stale={false} ask={vi.fn()} onClose={vi.fn()} />);
    const dialog = screen.getByRole("dialog", { name: /Ask about this plot/ });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: /question/i }));
  });

  it("asks with the current facts and shows the answer with links to its clauses", async () => {
    const label = citationLabel(farCitation);
    const ask = vi.fn(() =>
      Promise.resolve({ ok: true as const, answer: `Floor area is capped at FAR 7 (${label}).` }),
    );
    render(<AskDrawer evaluation={evaluation} stale={false} ask={ask} onClose={vi.fn()} />);
    fireEvent.change(screen.getByRole("textbox", { name: /question/i }), {
      target: { value: "What caps floor area?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    expect(ask).toHaveBeenCalledWith("What caps floor area?", buildFacts(evaluation));
    await screen.findByText(/capped at FAR 7/);
    const cited = screen.getByRole("list", { name: /Clauses cited/ });
    const link = within(cited).getByRole("link", { name: `${label} ↗` });
    expect(link.getAttribute("href")).toBe(sourcePageUrl(farCitation.source, farCitation.page));
  });

  it("a suggested question asks straight away", async () => {
    const ask = vi.fn(() => Promise.resolve({ ok: true as const, answer: "Because." }));
    render(<AskDrawer evaluation={evaluation} stale={false} ask={ask} onClose={vi.fn()} />);
    const chips = screen.getAllByRole("button", { name: /\?$/ });
    expect(chips.length).toBeGreaterThanOrEqual(2);
    const [first] = chips;
    if (!first) throw new Error("no suggestion");
    fireEvent.click(first);
    expect(ask).toHaveBeenCalledTimes(1);
    await screen.findByText("Because.");
  });

  it("shows a working state, then the error in plain words", async () => {
    let fail: (r: { ok: false; error: string }) => void = () => undefined;
    const ask = vi.fn(
      () =>
        new Promise<{ ok: false; error: string }>((r) => {
          fail = r;
        }),
    );
    render(<AskDrawer evaluation={evaluation} stale={false} ask={ask} onClose={vi.fn()} />);
    fireEvent.change(screen.getByRole("textbox", { name: /question/i }), {
      target: { value: "Hi?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    const asking = screen.getByRole<HTMLButtonElement>("button", { name: /Asking/ });
    expect(asking.disabled).toBe(true);
    act(() => {
      fail({ ok: false, error: "Too many questions: wait a minute and try again." });
    });
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toMatch(/wait a minute/);
    });
  });

  it("ignores an empty question", () => {
    const ask = vi.fn();
    render(<AskDrawer evaluation={evaluation} stale={false} ask={ask} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    expect(ask).not.toHaveBeenCalled();
  });

  it("says when the numbers are out of date", () => {
    render(<AskDrawer evaluation={evaluation} stale ask={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText(/Out of date/)).toBeTruthy();
  });

  it("closes on Esc and on Close", () => {
    const onClose = vi.fn();
    render(<AskDrawer evaluation={evaluation} stale={false} ask={vi.fn()} onClose={onClose} />);
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("Ask ✦ in the design dock (AC2, AC3)", () => {
  it("shows the button only when asking is available, and opens with it", () => {
    const { rerender } = render(
      <DesignDock evaluation={evaluation} selected="slab" onSelect={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: /Ask/ })).toBeNull();
    const onOpenAsk = vi.fn();
    rerender(
      <DesignDock
        evaluation={evaluation}
        selected="slab"
        onSelect={vi.fn()}
        onOpenAsk={onOpenAsk}
      />,
    );
    const button = screen.getByRole("button", { name: /Ask about this plot/ });
    expect(button.textContent).toBe("Ask ✦");
    fireEvent.click(button);
    expect(onOpenAsk).toHaveBeenCalledWith(button);
  });
});
