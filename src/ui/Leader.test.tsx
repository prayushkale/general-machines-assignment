// PK-104 AC3, AC5: the 1 px red leader line from the hovered cut row to the governed face.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Projector } from "../map/threeLayer.ts";
import type { StageMap } from "../map/maplibre.ts";
import { Leader } from "./StageOverlays.tsx";

afterEach(cleanup);

function fakeMap() {
  const frames = new Set<(p: Projector) => void>();
  const map = {
    setHighlight: vi.fn(),
    highlightAnchor: vi.fn((): [number, number, number] | null => [10, 20, 30]),
    onFrame: vi.fn((l: (p: Projector) => void) => {
      frames.add(l);
      return () => frames.delete(l);
    }),
  };
  const frame = (project: Projector = () => ({ x: 600, y: 300 })) => {
    act(() => {
      for (const l of frames) l(project);
    });
  };
  return { map, stageMap: map as unknown as StageMap, frame, frames };
}

function rowAt(right: number, top: number, height: number): HTMLElement {
  const row = document.createElement("button");
  document.body.append(row);
  row.getBoundingClientRect = () =>
    ({ left: 0, right, top, bottom: top + height, width: right, height, x: 0, y: top }) as DOMRect;
  return row;
}

const svg = () => document.querySelector<SVGSVGElement>("svg[data-leader]");

describe("Leader", () => {
  it("highlights the hovered cut and draws a 1 px red line from the row's right edge to the face", () => {
    const { map, stageMap, frame } = fakeMap();
    const row = rowAt(320, 100, 40);
    render(<Leader stageMap={stageMap} hovered={{ key: "setback", row }} />);
    expect(map.setHighlight).toHaveBeenLastCalledWith("setback");
    frame();
    const line = svg()?.querySelector("line");
    expect(line).toBeTruthy();
    expect(line?.getAttribute("x1")).toBe("320");
    expect(line?.getAttribute("y1")).toBe("120");
    expect(line?.getAttribute("x2")).toBe("600");
    expect(line?.getAttribute("y2")).toBe("300");
    expect(line?.getAttribute("stroke")).toBe("var(--limit)");
    expect(line?.getAttribute("stroke-width")).toBe("1");
    // Anchor dots at both ends.
    const dots = svg()?.querySelectorAll("circle") ?? [];
    expect(dots.length).toBe(2);
    expect(svg()?.style.pointerEvents).toBe("none");
    expect(svg()?.style.visibility).toBe("visible");
  });

  it("follows the projected face every frame (orbiting)", () => {
    const { stageMap, frame } = fakeMap();
    render(
      <Leader stageMap={stageMap} hovered={{ key: "height-plane", row: rowAt(300, 0, 20) }} />,
    );
    frame(() => ({ x: 500, y: 250 }));
    frame(() => ({ x: 700, y: 150 }));
    const line = svg()?.querySelector("line");
    expect(line?.getAttribute("x2")).toBe("700");
    expect(line?.getAttribute("y2")).toBe("150");
  });

  it("hides the line when the face is behind the camera", () => {
    const { stageMap, frame } = fakeMap();
    render(<Leader stageMap={stageMap} hovered={{ key: "floor-area", row: rowAt(300, 0, 20) }} />);
    frame(() => null);
    expect(svg()?.style.visibility).toBe("hidden");
  });

  it("redraws from the row's new place when the page or rail scrolls", () => {
    const { stageMap, frame } = fakeMap();
    const row = rowAt(300, 100, 20);
    render(<Leader stageMap={stageMap} hovered={{ key: "setback", row }} />);
    frame();
    row.getBoundingClientRect = () =>
      ({
        left: 0,
        right: 300,
        top: 40,
        bottom: 60,
        width: 300,
        height: 20,
        x: 0,
        y: 40,
      }) as DOMRect;
    act(() => {
      document.dispatchEvent(new Event("scroll"));
    });
    expect(svg()?.querySelector("line")?.getAttribute("y1")).toBe("50");
  });

  it("hides the line when the face lands outside the visible stage (phone: stage scrolled away)", () => {
    const { stageMap, frame } = fakeMap();
    const stage = document.createElement("div");
    document.body.append(stage);
    stage.getBoundingClientRect = () =>
      ({
        left: 0,
        right: 375,
        top: -600,
        bottom: -100,
        width: 375,
        height: 500,
        x: 0,
        y: -600,
      }) as DOMRect;
    render(
      <Leader
        stageMap={stageMap}
        hovered={{ key: "setback", row: rowAt(300, 100, 20) }}
        origin={{ current: stage }}
      />,
    );
    frame(() => ({ x: 200, y: 250 }));
    expect(svg()?.style.visibility).toBe("hidden");
  });

  it("AC5: draws in with motion, but appears at once with reduced motion", () => {
    const animate = vi.fn();
    Object.defineProperty(SVGElement.prototype, "animate", { value: animate, configurable: true });
    const matchMedia = vi.fn();
    Object.defineProperty(window, "matchMedia", { value: matchMedia, configurable: true });
    const media = (reduce: boolean) => matchMedia.mockReturnValue({ matches: reduce });
    try {
      const { stageMap } = fakeMap();
      media(false);
      const first = render(
        <Leader stageMap={stageMap} hovered={{ key: "setback", row: rowAt(300, 0, 20) }} />,
      );
      expect(animate).toHaveBeenCalledTimes(1);
      first.unmount();
      media(true);
      render(<Leader stageMap={stageMap} hovered={{ key: "setback", row: rowAt(300, 0, 20) }} />);
      expect(animate).toHaveBeenCalledTimes(1);
    } finally {
      Reflect.deleteProperty(window, "matchMedia");
      Reflect.deleteProperty(SVGElement.prototype, "animate");
    }
  });

  it("AC5: nothing hovered clears the highlight and draws no line", () => {
    const { map, stageMap, frame } = fakeMap();
    const row = rowAt(300, 0, 20);
    const { rerender } = render(
      <Leader stageMap={stageMap} hovered={{ key: "open-space", row }} />,
    );
    rerender(<Leader stageMap={stageMap} hovered={null} />);
    expect(map.setHighlight).toHaveBeenLastCalledWith(null);
    frame();
    expect(svg()).toBeNull();
  });

  it("AC5: unmounting (plot cleared) clears the highlight", () => {
    const { map, stageMap } = fakeMap();
    const { unmount } = render(
      <Leader stageMap={stageMap} hovered={{ key: "setback", row: rowAt(300, 0, 20) }} />,
    );
    unmount();
    expect(map.setHighlight).toHaveBeenLastCalledWith(null);
  });
});
