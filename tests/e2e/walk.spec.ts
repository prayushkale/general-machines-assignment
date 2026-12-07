import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-66 (spec 002 S12): "Street level" stands at eye height on the road looking at the plot;
// WASD / arrows walk and turn; Esc or a button goes back; on-screen buttons for touch; reduced
// motion → no easing.
const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const stageState = (page: Page) => stage(page).locator("[data-status]");
/** The map container: its camera pitch and, at street level, where the walker stands. */
const mapEl = (page: Page) => stage(page).locator("[data-neighbours-look]");
const streetLevel = (page: Page) =>
  stage(page).getByRole("button", { name: "Street level", exact: true });
const pad = (page: Page) => stage(page).getByRole("group", { name: "Street level controls" });
const EYE_LEVEL = /^(89\.\d|90\.0)$/;

async function ready(page: Page): Promise<string> {
  await page.goto("/");
  await tryExample(page);
  await expect(stageState(page)).toHaveAttribute("data-design", /.+/);
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
  return (await mapEl(page).getAttribute("data-pitch")) ?? "";
}

async function hold(page: Page, key: string, ms: number): Promise<void> {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

/** Metres between two `data-walk-at` values ("lng,lat"). */
function metresBetween(a: string, b: string): number {
  const [lng1 = 0, lat1 = 0] = a.split(",").map(Number);
  const [lng2 = 0, lat2 = 0] = b.split(",").map(Number);
  const m = 111_320;
  return Math.hypot((lng2 - lng1) * m * Math.cos((lat1 * Math.PI) / 180), (lat2 - lat1) * m);
}

/** Drag on the middle of the map by (dx, dy) pixels. */
async function dragMap(page: Page, dx: number, dy: number): Promise<void> {
  const box = await mapEl(page).boundingBox();
  if (!box) throw new Error("no map");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 3;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await offlineBasemap(page);
});

test("AC1 + AC2: street level at eye height; WASD / arrows walk and turn; Esc goes back", async ({
  page,
}) => {
  const before = await ready(page);
  await streetLevel(page).click();
  await expect(stageState(page)).toHaveAttribute("data-walking", "true");
  await expect(streetLevel(page)).toHaveAttribute("aria-pressed", "true");
  await expect(mapEl(page)).toHaveAttribute("data-pitch", EYE_LEVEL);
  await expect(pad(page)).toBeVisible();

  const at = (await mapEl(page).getAttribute("data-walk-at")) ?? "";
  await hold(page, "KeyW", 400);
  await expect(mapEl(page)).not.toHaveAttribute("data-walk-at", at);

  const heading = (await mapEl(page).getAttribute("data-walk-heading")) ?? "";
  await hold(page, "ArrowLeft", 300);
  await expect(mapEl(page)).not.toHaveAttribute("data-walk-heading", heading);

  await page.keyboard.press("Escape");
  await expect(stageState(page)).toHaveAttribute("data-walking", "false");
  await expect(pad(page)).toBeHidden();
  await expect(mapEl(page)).toHaveAttribute("data-pitch", before);
});

test("AC2: on-screen buttons walk, and Exit goes back with focus on Street level", async ({
  page,
}) => {
  await ready(page);
  await streetLevel(page).click();
  await expect(mapEl(page)).toHaveAttribute("data-pitch", EYE_LEVEL);

  const at = (await mapEl(page).getAttribute("data-walk-at")) ?? "";
  await pad(page).getByRole("button", { name: "Walk forward" }).hover();
  await page.mouse.down();
  await page.waitForTimeout(400);
  await page.mouse.up();
  await expect(mapEl(page)).not.toHaveAttribute("data-walk-at", at);

  await pad(page).getByRole("button", { name: "Exit street level" }).click();
  await expect(stageState(page)).toHaveAttribute("data-walking", "false");
  await expect(streetLevel(page)).toBeFocused();
});

test("the session keeps the view from before street level", async ({ page }) => {
  const before = await ready(page);
  await streetLevel(page).click();
  await expect(mapEl(page)).toHaveAttribute("data-pitch", EYE_LEVEL);
  await hold(page, "KeyW", 300);
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
  await page.reload();
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
  await expect(stageState(page)).toHaveAttribute("data-walking", "false");
  await expect(mapEl(page)).toHaveAttribute("data-pitch", before);
});

test("AC3: with reduced motion the camera jumps to street level (no easing)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  // Time from the click to the eye-level camera being written; an eased move takes 800 ms.
  const ms = await page.evaluate(
    (re) =>
      new Promise<number>((resolve) => {
        const el = document.querySelector<HTMLElement>("[data-neighbours-look]");
        const button = [...document.querySelectorAll("button")].find(
          (b) => b.textContent.trim() === "Street level",
        );
        if (!el || !button) {
          resolve(Infinity);
          return;
        }
        const start = performance.now();
        new MutationObserver(() => {
          if (new RegExp(re).test(el.dataset["pitch"] ?? "")) resolve(performance.now() - start);
        }).observe(el, { attributes: true, attributeFilter: ["data-pitch"] });
        button.click();
      }),
    EYE_LEVEL.source,
  );
  expect(ms).toBeLessThan(400);
});

test("Plan while walking goes back to the view before street level, top-down", async ({ page }) => {
  await ready(page);
  const zoom = (await mapEl(page).getAttribute("data-zoom")) ?? "";
  const minZoom = (await mapEl(page).getAttribute("data-min-zoom")) ?? "";
  await streetLevel(page).click();
  await expect(mapEl(page)).toHaveAttribute("data-pitch", EYE_LEVEL);
  await hold(page, "KeyW", 300);

  await stage(page).getByRole("button", { name: "Plan", exact: true }).click();
  await expect(stageState(page)).toHaveAttribute("data-walking", "false");
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
  await expect(mapEl(page)).toHaveAttribute("data-pitch", "0.0");
  await expect(mapEl(page)).toHaveAttribute("data-zoom", zoom);
  await expect(mapEl(page)).toHaveAttribute("data-min-zoom", minZoom);
});

test("Street level again while easing back still returns to the first view", async ({ page }) => {
  const pitch = await ready(page);
  const zoom = (await mapEl(page).getAttribute("data-zoom")) ?? "";
  await streetLevel(page).click();
  await expect(mapEl(page)).toHaveAttribute("data-pitch", EYE_LEVEL);
  // Esc puts focus back on Street level; Enter at once re-enters mid-ease.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await expect(stageState(page)).toHaveAttribute("data-walking", "true");
  await expect(mapEl(page)).toHaveAttribute("data-pitch", EYE_LEVEL);
  await page.keyboard.press("Escape");
  await expect(stageState(page)).toHaveAttribute("data-walking", "false");
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
  await expect(mapEl(page)).toHaveAttribute("data-pitch", pitch);
  await expect(mapEl(page)).toHaveAttribute("data-zoom", zoom);
});

test("PK-103 AC3: dragging on the map looks around and up past the ground-pitch cap", async ({
  page,
}) => {
  await ready(page);
  await streetLevel(page).click();
  await expect(mapEl(page)).toHaveAttribute("data-pitch", EYE_LEVEL);
  await expect(mapEl(page)).toHaveAttribute("data-walk-pitch", "0.0");
  // A finger drag looks around too: the browser must not take it as a page scroll (which
  // cancels the pointer), and MapLibre's own touch-action goes with its drag handlers.
  const canvasContainer = page.locator(".maplibregl-canvas-container");
  await expect(canvasContainer).toHaveCSS("touch-action", "none");

  const heading = (await mapEl(page).getAttribute("data-walk-heading")) ?? "";
  await dragMap(page, 200, 0);
  await expect(mapEl(page)).not.toHaveAttribute("data-walk-heading", heading);
  // Still walking: the drag turned the walker, it did not pan the map or leave street level.
  await expect(stageState(page)).toHaveAttribute("data-walking", "true");

  await dragMap(page, 0, -400);
  const lookUp = Number(await mapEl(page).getAttribute("data-walk-pitch"));
  expect(lookUp).toBeGreaterThan(30);
  expect(lookUp).toBeLessThanOrEqual(75);
  // Looking up into the sky: the camera's pitch is past MapLibre's usual 85° cap.
  expect(Number(await mapEl(page).getAttribute("data-pitch"))).toBeGreaterThan(100);

  // Walking and turning with the keys keep the look: no snap back to level.
  const looked = await mapEl(page).getAttribute("data-walk-pitch");
  await hold(page, "KeyW", 300);
  await hold(page, "ArrowLeft", 300);
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
  await expect(mapEl(page)).toHaveAttribute("data-walk-pitch", looked ?? "");
  expect(Number(await mapEl(page).getAttribute("data-pitch"))).toBeGreaterThan(100);

  await dragMap(page, 0, 2000);
  await expect(mapEl(page)).toHaveAttribute("data-walk-pitch", "-35.0");

  await page.keyboard.press("Escape");
  await expect(stageState(page)).toHaveAttribute("data-walking", "false");
});

test("PK-103: Esc after looking up into the sky returns to the view before", async ({ page }) => {
  const pitch = await ready(page);
  await streetLevel(page).click();
  await expect(mapEl(page)).toHaveAttribute("data-pitch", EYE_LEVEL);
  await dragMap(page, 0, -400);
  expect(Number(await mapEl(page).getAttribute("data-pitch"))).toBeGreaterThan(100);

  await page.keyboard.press("Escape");
  await expect(stageState(page)).toHaveAttribute("data-walking", "false");
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
  await expect(mapEl(page)).toHaveAttribute("data-pitch", pitch);
  await expect(mapEl(page)).not.toHaveAttribute("data-walk-pitch", /.*/);
  // The look-around hand and the walk's touch-action go with the walk.
  const inline = await page
    .locator(".maplibregl-canvas-container")
    .evaluate((el: HTMLElement) => [
      el.style.touchAction,
      el.querySelector("canvas")?.style.cursor,
    ]);
  expect(inline).toEqual(["", ""]);
});

test("PK-103 (WCAG 2.5.7): R / F and the Look buttons tilt without dragging", async ({ page }) => {
  await ready(page);
  await streetLevel(page).click();
  await expect(mapEl(page)).toHaveAttribute("data-walk-pitch", "0.0");

  await hold(page, "KeyR", 400);
  const up = Number(await mapEl(page).getAttribute("data-walk-pitch"));
  expect(up).toBeGreaterThan(5);

  const lookDown = pad(page).getByRole("button", { name: "Look down" });
  const box = await lookDown.boundingBox();
  if (!box) throw new Error("no Look down button");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await page.mouse.up();
  expect(Number(await mapEl(page).getAttribute("data-walk-pitch"))).toBeLessThan(up - 5);
  await expect(stageState(page)).toHaveAttribute("data-walking", "true");
});

test("PK-103 AC1: walking is brisk, and Shift goes faster still", async ({ page }) => {
  await ready(page);
  await streetLevel(page).click();
  await expect(mapEl(page)).toHaveAttribute("data-pitch", EYE_LEVEL);
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");

  // Speeds (metres per second of hold), not distances: a slow frame on a busy machine shortens
  // one hold and not the other.
  const speed = async (shift: boolean): Promise<number> => {
    const from = (await mapEl(page).getAttribute("data-walk-at")) ?? "";
    if (shift) await page.keyboard.down("Shift");
    const t0 = Date.now();
    await hold(page, "KeyW", 800);
    const seconds = (Date.now() - t0) / 1000;
    if (shift) await page.keyboard.up("Shift");
    const to = (await mapEl(page).getAttribute("data-walk-at")) ?? "";
    return metresBetween(from, to) / seconds;
  };
  const walk = await speed(false);
  // 12 m/s; the old 4 m/s could not pass this.
  expect(walk).toBeGreaterThan(7);
  const sprint = await speed(true);
  // 24 m/s, twice the walk (exactly so in the unit tests).
  expect(sprint).toBeGreaterThan(walk * 1.4);
});
