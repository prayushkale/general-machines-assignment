import { expect, test, type Locator, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-53: on a phone, MapLibre's compact map credits opened on load and covered the bottom third of
// the stage until the first drag. They now fold to the ⓘ button after five seconds or on the first
// drag, whichever comes first (OSMF Attribution Guidelines §1.5.2). Wider maps are unchanged.

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const credits = (page: Page) => stage(page).locator(".maplibregl-ctrl-attrib");
const creditsText = (page: Page) => credits(page).locator(".maplibregl-ctrl-attrib-inner");
const OPEN = /maplibregl-compact-show/;

type Box = { x: number; y: number; width: number; height: number };
async function box(l: Locator): Promise<Box> {
  const b = await l.boundingBox();
  if (!b) throw new Error("element has no box");
  return b;
}
const hit = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * Record, in page time, when the credits first open and first fold: the stage takes a moment to
 * become "ready", so a clock started by the test would start late.
 */
async function watchCredits(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const times: { opened?: number; folded?: number } = {};
    (window as unknown as { creditTimes: typeof times }).creditTimes = times;
    new MutationObserver(() => {
      const el = document.querySelector(".maplibregl-ctrl-attrib");
      if (!el) return;
      const open = el.classList.contains("maplibregl-compact-show");
      if (open && times.opened === undefined) times.opened = performance.now();
      if (!open && times.opened !== undefined && times.folded === undefined) {
        times.folded = performance.now();
      }
    }).observe(document, { subtree: true, attributeFilter: ["class"] });
  });
}
const creditTimes = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { creditTimes: { opened?: number; folded?: number } }).creditTimes,
  );

/** Load the example and wait until MapLibre opens the credits (once a source brings its text). */
async function openStage(page: Page): Promise<void> {
  await offlineBasemap(page);
  await watchCredits(page);
  await page.goto("/");
  await tryExample(page);
  await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
  await expect(credits(page)).toHaveClass(OPEN);
  await expect(creditsText(page)).toBeVisible();
}

test.describe("map credits on a phone (375 px)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
  });

  test("open on load, fold to ⓘ after five seconds untouched, and ⓘ shows them again", async ({
    page,
  }) => {
    await openStage(page);
    await expect(credits(page)).not.toHaveClass(OPEN, { timeout: 8_000 });
    // They stayed readable for the five seconds the guideline asks for, and no longer.
    const { opened = NaN, folded = NaN } = await creditTimes(page);
    expect(folded - opened).toBeGreaterThanOrEqual(4_950);
    expect(folded - opened).toBeLessThan(6_000);
    await expect(creditsText(page)).toBeHidden();

    // The folded ⓘ button is clear of the Plan|3D and recentre controls.
    const info = await box(credits(page));
    expect(hit(info, await box(stage(page).getByRole("group", { name: "View" })))).toBe(false);
    expect(
      hit(info, await box(stage(page).getByRole("button", { name: "Recentre on the plot" }))),
    ).toBe(false);

    await credits(page).locator(".maplibregl-ctrl-attrib-button").click();
    await expect(credits(page)).toHaveClass(OPEN);
    await expect(creditsText(page)).toBeVisible();
    await expect(creditsText(page)).toContainText("© OpenStreetMap contributors");
    await expect(creditsText(page)).toContainText("BMA City Planning");
  });

  test("fold at once on the first drag, before the five seconds are up", async ({ page }) => {
    await openStage(page);
    // On a phone the example button sits below the stage, so the page has scrolled past it; the
    // canvas still runs above the fold, so grab it low down, clear of the plot.
    await stage(page).scrollIntoViewIfNeeded();
    const canvas = await box(stage(page).locator(".maplibregl-canvas"));
    const x = canvas.x + canvas.width * 0.2;
    const y = canvas.y + canvas.height * 0.6;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 20, { steps: 6 });
    await page.mouse.up();
    await expect(credits(page)).not.toHaveClass(OPEN, { timeout: 1_000 });
    // The drag folded them, not the five-second timer.
    const { opened = NaN, folded = NaN } = await creditTimes(page);
    expect(folded - opened).toBeLessThan(4_900);
  });
});

test("wide map (1440 px): the credits stay open past five seconds, as before", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStage(page);
  await page.waitForTimeout(5_500);
  await expect(credits(page)).toHaveClass(OPEN);
  await expect(creditsText(page)).toBeVisible();
});
