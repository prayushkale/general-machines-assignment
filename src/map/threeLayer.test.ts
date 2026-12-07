// PK-104: the hovered cut's lit faces across the layer's lifecycle (scene updates, the carve,
// clear). No renderer: update() builds the scene without a map, and the anchor says what is lit.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ASSUMPTIONS, RULESETS, evaluate, type Vec2 } from "../domain/index.ts";
import type { OkEvaluation } from "../state/store.ts";
import { createThreeLayer, type EnvelopeScene } from "./threeLayer.ts";

const square: Vec2[] = [
  [0, 0],
  [80, 0],
  [80, 80],
  [0, 80],
];

function scene(carveKey: string): EnvelopeScene {
  const r = evaluate({
    plotLocal: square,
    frontageEdge: 0,
    roadWidthM: 30,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
  }) as OkEvaluation;
  return {
    origin: [100.54, 13.74],
    plot: r.plot.ccwLocal,
    frontageEdge: r.plot.frontageEdge,
    envelope: r.envelope,
    design: null,
    showRemoved: true,
    carveKey,
  };
}

let reduce = true;
beforeEach(() => {
  reduce = true;
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => ({ matches: reduce })),
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  Reflect.deleteProperty(window, "matchMedia");
  vi.restoreAllMocks();
});

describe("threeLayer highlight", () => {
  it("lights nothing until a cut is hovered, then anchors on its faces", () => {
    const three = createThreeLayer();
    three.update(scene("a"));
    expect(three.highlightAnchor()).toBeNull();
    three.setHighlight("setback");
    const at = three.highlightAnchor();
    expect(at).not.toBeNull();
    expect(at?.[2]).toBeGreaterThan(0);
    three.setHighlight("open-space");
    expect(three.highlightAnchor()?.[2]).toBeLessThan(0.5);
    three.setHighlight(null);
    expect(three.highlightAnchor()).toBeNull();
  });

  it("keeps the hovered cut lit across a what-if update (rebuild)", () => {
    const three = createThreeLayer();
    three.update(scene("a"));
    three.setHighlight("height-plane");
    three.update(scene("a"));
    expect(three.highlightAnchor()).not.toBeNull();
  });

  it("drops the faces on clear, and lights the same cut again on the next scene", () => {
    const three = createThreeLayer();
    three.update(scene("a"));
    three.setHighlight("floor-area");
    three.clear();
    expect(three.highlightAnchor()).toBeNull();
    three.update(scene("b"));
    expect(three.highlightAnchor()).not.toBeNull();
  });

  it("stays dark while the carve plays, and lights once it lands", () => {
    reduce = false;
    const three = createThreeLayer();
    three.update(scene("a"));
    three.setHighlight("setback");
    expect(three.highlightAnchor()).toBeNull();
    expect(three.skip()).toBe(true);
    expect(three.highlightAnchor()).not.toBeNull();
  });
});
