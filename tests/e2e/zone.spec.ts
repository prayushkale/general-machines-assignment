import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-61 (spec 002 §S7): the map opens framed on the พ.5 zone, cannot zoom out past it, cannot be
// panned away from it, and tilts to 85°. The map writes its camera onto its container as data
// attributes (data-zoom, data-min-zoom, data-pitch, data-view-bounds = "w,s,e,n").

/** The พ.5 bounding box (spec §S7 AC2). */
const ZONE = { w: 100.5126, s: 13.7163, e: 100.5651, n: 13.7575 };

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const stageState = (page: Page) => stage(page).locator("[data-status]");
const mapEl = (page: Page) => stage(page).locator("[data-zoom]");

async function camera(page: Page) {
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
  const el = mapEl(page);
  const num = async (name: string) => Number(await el.getAttribute(name));
  const [w, s, e, n] = ((await el.getAttribute("data-view-bounds")) ?? "").split(",").map(Number);
  return {
    zoom: await num("data-zoom"),
    minZoom: await num("data-min-zoom"),
    pitch: await num("data-pitch"),
    view: { w: w ?? NaN, s: s ?? NaN, e: e ?? NaN, n: n ?? NaN },
  };
}

/** A point on the bare map canvas: the "No plot yet" card covers the centre of the empty stage. */
async function canvasPoint(page: Page) {
  const box = await stage(page).locator(".maplibregl-canvas").boundingBox();
  if (!box) throw new Error("no map canvas");
  const x = box.x + box.width * 0.2;
  const y = box.y + box.height * 0.2;
  const hit = await page.evaluate(
    ([px, py]) => document.elementFromPoint(px ?? 0, py ?? 0)?.className ?? "",
    [x, y],
  );
  expect(hit).toContain("maplibregl-canvas");
  return { x, y, box };
}

test.describe("PK-61 zone framing and limits", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
    await page.goto("/");
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
  });

  test("AC3: the empty first load frames the whole zone, top-down", async ({ page }) => {
    await expect(stageState(page)).toHaveAttribute("data-view", "plan");
    const { view, pitch } = await camera(page);
    expect(pitch).toBe(0);
    expect(view.w).toBeLessThanOrEqual(ZONE.w);
    expect(view.e).toBeGreaterThanOrEqual(ZONE.e);
    expect(view.s).toBeLessThanOrEqual(ZONE.s);
    expect(view.n).toBeGreaterThanOrEqual(ZONE.n);
  });

  test("AC5: zooming out stops at minZoom, with the whole zone still on screen", async ({
    page,
  }) => {
    const { x, y } = await canvasPoint(page);
    await page.mouse.move(x, y);
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 600);
    // The wheel zoom animates: wait until it has come to rest at the limit.
    await expect
      .poll(async () => {
        const c = await camera(page);
        return c.zoom - c.minZoom;
      })
      .toBeLessThan(0.01);
    const after = await camera(page);
    expect(after.zoom).toBeGreaterThanOrEqual(after.minZoom - 0.001);
    expect(after.view.w).toBeLessThanOrEqual(ZONE.w);
    expect(after.view.e).toBeGreaterThanOrEqual(ZONE.e);
    expect(after.view.s).toBeLessThanOrEqual(ZONE.s);
    expect(after.view.n).toBeGreaterThanOrEqual(ZONE.n);
    // More wheel does nothing.
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 600);
    await page.waitForTimeout(300);
    expect((await camera(page)).zoom).toBeCloseTo(after.zoom, 2);
  });

  test("AC5: panning clamps, the zone never leaves the screen", async ({ page }) => {
    const { x, y, box } = await canvasPoint(page);
    // Zoom in (about 2 levels) first, so there is room to pan at all.
    await page.mouse.move(x, y);
    // The centre clamp (not maxBounds) stops the pan from about minZoom + 1.8 up: go past it.
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -600);
    await expect
      .poll(async () => {
        const c = await camera(page);
        return c.zoom - c.minZoom;
      })
      .toBeGreaterThan(2.2);
    // Drag hard towards the south-east many times: unclamped, the view would leave the zone far
    // to the north-west.
    const [x0, y0] = [box.x + 40, box.y + 40];
    const [x1, y1] = [box.x + box.width - 40, box.y + box.height - 40];
    for (let i = 0; i < 6; i++) {
      await page.mouse.move(x0, y0);
      await page.mouse.down();
      // One step per frame, as a hand would: MapLibre reads drags once per frame.
      for (let step = 1; step <= 8; step++) {
        await page.mouse.move(x0 + ((x1 - x0) * step) / 8, y0 + ((y1 - y0) * step) / 8);
        await page.waitForTimeout(20);
      }
      await page.mouse.up();
    }
    // MapLibre closes a drag on its next frame or input; headless, nothing draws once the map is
    // still, so a plain click on the map (no effect outside drawing) closes the last one.
    await page.mouse.click(x, y);
    const { view } = await camera(page);
    // The pan stopped at the limit: the view's centre sits on the zone's north-west corner, so
    // a quarter of the screen is still zone …
    const cx = (view.w + view.e) / 2;
    const cy = (view.s + view.n) / 2;
    expect(cx).toBeCloseTo(ZONE.w, 3);
    expect(cy).toBeCloseTo(ZONE.n, 3);
    // … and more dragging moves it no further.
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    for (let step = 1; step <= 8; step++) {
      await page.mouse.move(x0 + ((x1 - x0) * step) / 8, y0 + ((y1 - y0) * step) / 8);
      await page.waitForTimeout(20);
    }
    await page.mouse.up();
    await page.mouse.click(x, y);
    expect((await camera(page)).view).toEqual(view);
  });

  test("AC2: a window of another shape gets new limits, and the zone still fits", async ({
    page,
  }) => {
    const before = await camera(page);
    await page.setViewportSize({ width: 700, height: 1000 });
    await expect.poll(async () => (await camera(page)).minZoom).not.toBeCloseTo(before.minZoom, 2);
    const { x, y } = await canvasPoint(page);
    await page.mouse.move(x, y);
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 600);
    await expect
      .poll(async () => {
        const c = await camera(page);
        return c.zoom - c.minZoom;
      })
      .toBeLessThan(0.01);
    const { view } = await camera(page);
    expect(view.w).toBeLessThanOrEqual(ZONE.w);
    expect(view.e).toBeGreaterThanOrEqual(ZONE.e);
    expect(view.s).toBeLessThanOrEqual(ZONE.s);
    expect(view.n).toBeGreaterThanOrEqual(ZONE.n);
  });

  test("AC4: the camera tilts up to 85°, not further", async ({ page }) => {
    await tryExample(page);
    await expect(stageState(page)).toHaveAttribute("data-view", "3d");
    await camera(page);
    await stage(page).locator(".maplibregl-canvas").focus();
    // MapLibre keyboard: Shift + ↑ tilts the camera 10° per press.
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Shift+ArrowUp");
      await camera(page);
    }
    expect((await camera(page)).pitch).toBeCloseTo(85, 0);
  });
});

// PK-63 (spec 002 §S9): zoomed out, the zone is named by a large centred label over a tint and a
// dimmed city; zooming in fades them, leaving the outline. The fills are checked in the unit
// tests (zone.test.ts) and on the Review Checkpoint screenshots; here, the label.
const ZONE_LABEL = "พ.5 Commercial · Central Bangkok (Silom · Sathorn · Ratchaprasong)";

test.describe("PK-63 zone intro", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
    await page.goto("/");
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
  });

  test("AC1/AC3: the zoomed-out first load shows the zone's name as real, readable text", async ({
    page,
  }) => {
    const { zoom } = await camera(page);
    expect(zoom).toBeLessThanOrEqual(14);
    const label = stage(page).getByText("พ.5 Commercial", { exact: true }).locator("..");
    await expect(label).toHaveText(ZONE_LABEL);
    await expect(label).toHaveCSS("opacity", "1");
    await expect(label).toBeInViewport();
    // Centred across the stage.
    const s = await stage(page).boundingBox();
    const l = await label.boundingBox();
    if (!s || !l) throw new Error("no boxes");
    expect(Math.abs(l.x + l.width / 2 - (s.x + s.width / 2))).toBeLessThan(2);
    // It never blocks the map underneath.
    await expect(label).toHaveCSS("pointer-events", "none");
  });

  test("AC1: the dim and tint lie over the city (so it is dimmed too), under the outline", async ({
    page,
  }) => {
    // The city loads on the empty first load too; wait until its layers are on the map.
    await expect(mapEl(page)).not.toHaveAttribute("data-neighbours-look", "none");
    await expect(mapEl(page)).toHaveAttribute("data-zone-intro", "over-city");
  });

  test("the label stays at the top while a plot is being drawn, clear of the corners", async ({
    page,
  }) => {
    const label = stage(page).getByText("พ.5 Commercial", { exact: true }).locator("..");
    await page
      .getByRole("region", { name: "No plot yet" })
      .getByRole("button", { name: "Draw a plot" })
      .click();
    await expect(page.getByRole("region", { name: "No plot yet" })).toHaveCount(0);
    await expect(label).toHaveAttribute("data-at-top", "true");
    await expect(label).toHaveCSS("opacity", "1");
    // The label's centre stays in the top third of the stage, clear of the middle where the
    // corners go (centred, it would sit at one half).
    await expect
      .poll(async () => {
        const s = await stage(page).boundingBox();
        const l = await label.boundingBox();
        if (!s || !l) return NaN;
        return (l.y + l.height / 2 - s.y) / s.height;
      })
      .toBeLessThan(1 / 3);
  });

  test("AC2: zooming in fades the label out; zooming back out brings it back", async ({ page }) => {
    const label = stage(page).getByText("พ.5 Commercial", { exact: true }).locator("..");
    const { x, y } = await canvasPoint(page);
    await page.mouse.move(x, y);
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -600);
    await expect.poll(async () => (await camera(page)).zoom).toBeGreaterThan(15);
    await expect(label).toHaveCSS("opacity", "0");
    await expect(label).toHaveAttribute("aria-hidden", "true");
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 600);
    await expect.poll(async () => (await camera(page)).zoom).toBeLessThan(14);
    await expect(label).toHaveCSS("opacity", "1");
  });
});
