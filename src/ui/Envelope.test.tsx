// Story 2 UI: Result line heights, the "Show what the law removes" toggle (DESIGN §2, §7.3),
// the "Setbacks leave no buildable area" error (DESIGN §8, AC5), the stage states (DESIGN §8:
// no WebGL2 (AC6), loading, load failed, context lost) and the removed-air ghost geometry.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { BufferGeometry } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ASSUMPTIONS, RULESETS, evaluate, type Vec2 } from "../domain/index.ts";
import { ghostGeometry, plotFill } from "../map/ghost.ts";
import type { SiteLoad } from "../data/loaders.ts";
import type { StageMap, StageMapOptions } from "../map/maplibre.ts";
import { createAppStore, type AppStore, type OkEvaluation } from "../state/store.ts";
import { App } from "./App.tsx";
import { CutList } from "./CutList.tsx";

// The real map chunk needs WebGL; the stage tests drive a stand-in.
const mapChunk = vi.hoisted(() => {
  const chunk: { createStageMap: (opts: StageMapOptions) => StageMap } = {
    createStageMap: () => {
      throw new Error("not set");
    },
  };
  return chunk;
});
vi.mock("../map/maplibre.ts", () => ({
  createStageMap: (opts: StageMapOptions) => mapChunk.createStageMap(opts),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const WORLD: [number, number, number, number] = [-180, -90, 180, 90];

/** 40 m frontage × 5 m deep: setbacks (high or low-rise) leave nothing. */
const STRIP_40x5: Vec2[] = [
  [0, 0],
  [40, 0],
  [40, 5],
  [0, 5],
];

function evaluatePlot(plot: Vec2[], roadWidthM = 30): OkEvaluation {
  return evaluate({
    plotLocal: plot,
    frontageEdge: 0,
    roadWidthM,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
  }) as OkEvaluation;
}

function syncStore(): AppStore {
  return createAppStore((cb) => {
    cb();
  }, "ratchadamri");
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
    const r = evaluatePlot(STRIP_40x5);
    render(
      <CutList
        evaluation={r}
        lastValid={r}
        noPlot={false}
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

/** A WebGL2 probe that succeeds, so the stage goes on to load the (stand-in) map chunk. */
function fakeWebGL2(): void {
  const gl = { getExtension: () => ({ loseContext: () => undefined }) };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((id: string) =>
    id === "webgl2" ? gl : null) as never);
}

function fakeStageMap(update = vi.fn()): StageMap {
  const off = () => undefined;
  return {
    update,
    setSite: vi.fn(),
    setView: vi.fn(),
    setNeighbours: vi.fn(),
    setBaseLayer: vi.fn(),
    setLots: vi.fn(),
    showLot: vi.fn(),
    onLotClick: () => () => undefined,
    recentre: vi.fn(),
    replayBuild: vi.fn(),
    onBuild: () => off,
    onFrame: () => off,
    setHighlight: vi.fn(),
    highlightAnchor: () => null,
    onRotate: () => off,
    onZoom: () => off,
    onCameraIdle: () => off,
    destroy: vi.fn(),
    clear: vi.fn(),
    setDraw: vi.fn(),
    goTo: vi.fn(),
    startWalk: vi.fn(),
    holdWalk: vi.fn(),
    exitWalk: vi.fn(),
    onWalk: () => off,
    camera: () => ({ center: [100.54, 13.745], zoom: 16, bearing: 0, pitch: 0 }),
  };
}

describe("stage states (DESIGN §8)", () => {
  it("says the 3D view could not load, with a Reload button, when the map chunk fails", async () => {
    fakeWebGL2();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mapChunk.createStageMap = () => {
      throw new Error("chunk failed");
    };
    render(<App store={syncStore()} />);
    expect((await screen.findByRole("alert")).textContent).toContain("The 3D view could not load.");
    expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
    expect(screen.queryByText(/isn't available in this browser/)).toBeNull();
    expect(console.error).toHaveBeenCalled();
  });

  it("shows a loading chip until the basemap and the city arrive, then the 3D view", async () => {
    fakeWebGL2();
    let opts: StageMapOptions | undefined;
    const update = vi.fn();
    mapChunk.createStageMap = (o) => {
      opts = o;
      return fakeStageMap(update);
    };
    const empty = { type: "FeatureCollection" as const, bbox: WORLD, features: [] };
    const city: SiteLoad = {
      status: "ok",
      data: { bbox: WORLD, buildings: empty, roads: empty },
    };
    const { container } = render(
      <App store={syncStore()} loadSite={() => Promise.resolve(city)} />,
    );
    expect(screen.getByText("Loading surrounding city…")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Recentre on the plot" })).toBeTruthy();
    expect(container.querySelector("[data-status]")?.getAttribute("data-status")).toBe("ready");
    expect(update).toHaveBeenCalled();
    act(() => {
      opts?.onBasemap("loaded");
    });
    expect(screen.queryByText("Loading surrounding city…")).toBeNull();
    // The city comes from our own files (Story 5): a failed basemap only means plain ground.
    act(() => {
      opts?.onBasemap("fallback");
    });
    expect(screen.queryByText(/could not load/)).toBeNull();
  });

  it("pauses on a lost context (not the no-WebGL copy) and comes back when restored", async () => {
    fakeWebGL2();
    let opts: StageMapOptions | undefined;
    mapChunk.createStageMap = (o) => {
      opts = o;
      return fakeStageMap();
    };
    render(<App store={syncStore()} />);
    await screen.findByRole("button", { name: "Recentre on the plot" });
    act(() => {
      opts?.onContextLost();
    });
    expect(screen.getByText("3D view paused; restoring…")).toBeTruthy();
    expect(screen.queryByText(/isn't available in this browser/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Recentre on the plot" })).toBeNull();
    act(() => {
      opts?.onContextRestored();
    });
    expect(screen.queryByText("3D view paused; restoring…")).toBeNull();
    expect(screen.getByRole("button", { name: "Recentre on the plot" })).toBeTruthy();
  });
});

/** Triangles of a non-indexed geometry, as [x, y, z] corners. */
function triangles(g: BufferGeometry): number[][][] {
  const p = g.getAttribute("position");
  const out: number[][][] = [];
  for (let i = 0; i < p.count; i += 3) {
    out.push([0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]));
  }
  return out;
}
const area2d = ([a, b, c]: number[][]) =>
  Math.abs(
    ((b?.[0] ?? 0) - (a?.[0] ?? 0)) * ((c?.[1] ?? 0) - (a?.[1] ?? 0)) -
      ((c?.[0] ?? 0) - (a?.[0] ?? 0)) * ((b?.[1] ?? 0) - (a?.[1] ?? 0)),
  ) / 2;
const flatAt = (z: number) => (t: number[][]) => t.every((v) => Math.abs((v[2] ?? 0) - z) < 1e-6);

describe("removed-air ghost (DESIGN §2, §13)", () => {
  const square: Vec2[] = [
    [0, 0],
    [80, 0],
    [80, 80],
    [0, 80],
  ];
  // 40 m square minus its 20 m north-east quarter: a concave plot.
  const lPlot: Vec2[] = [
    [0, 0],
    [40, 0],
    [40, 20],
    [20, 20],
    [20, 40],
    [0, 40],
  ];

  it("never hatches inside the allowed volume", () => {
    const r = evaluatePlot(square);
    const top = r.envelope.backLineHeightM;
    const g = ghostGeometry(r.plot.ccwLocal, r.envelope, top);
    const p = g.getAttribute("position");
    // Inside the 6 m inset, ghost vertices sit only on the block top or on walls along the
    // inset edge (x or y = 6 / 74); none is on the envelope roof inside the inset.
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const strictlyInside = x > 6 + 1e-6 && x < 74 - 1e-6 && y > 6 + 1e-6 && y < 74 - 1e-6;
      if (strictlyInside) expect(z).toBeCloseTo(top, 6);
    }
    g.dispose();
  });

  it("lids the whole plot at the block top, concave plots included (earcut, not a fan)", () => {
    const r = evaluatePlot(lPlot, 8);
    const top = 40;
    const g = ghostGeometry(r.plot.ccwLocal, r.envelope, top);
    const lid = triangles(g).filter(flatAt(top));
    const lidArea = lid.reduce((sum, t) => sum + area2d(t), 0);
    expect(lidArea).toBeCloseTo(r.plot.areaM2, 3);
    // Every lid triangle lies inside the L (a fan from corner 0 would cross the notch).
    for (const t of lid) {
      const cx = t.reduce((s, v) => s + (v[0] ?? 0), 0) / 3;
      const cy = t.reduce((s, v) => s + (v[1] ?? 0), 0) / 3;
      expect(cx > 20 && cy > 20).toBe(false);
    }
    g.dispose();
  });

  it("with no buildable area, the whole plot is setback: a full-height ghost and a ground fill", () => {
    const r = evaluatePlot(STRIP_40x5);
    expect(r.envelope.insetPolygon).toHaveLength(0);
    const g = ghostGeometry(r.plot.ccwLocal, r.envelope, 10);
    expect(
      triangles(g)
        .filter(flatAt(10))
        .reduce((s, t) => s + area2d(t), 0),
    ).toBeCloseTo(200, 6);
    const fill = plotFill(r.plot.ccwLocal, 0.02);
    expect(triangles(fill).reduce((s, t) => s + area2d(t), 0)).toBeCloseTo(200, 6);
    g.dispose();
    fill.dispose();
  });
});
