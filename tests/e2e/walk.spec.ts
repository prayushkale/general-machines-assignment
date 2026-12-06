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
