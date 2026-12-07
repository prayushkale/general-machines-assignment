import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-62 (spec 002 S8): Plan is flat (pitch 0, neighbours as flat footprints, our massing still
// drawn); 3D offers Neighbours Solid / Ghost / Off, saved with the session.
const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const stageState = (page: Page) => stage(page).locator("[data-status]");
/** The map container: what the map actually shows (look) and its camera pitch. */
const mapEl = (page: Page) => stage(page).locator("[data-neighbours-look]");
const neighbours = (page: Page) => stage(page).getByRole("group", { name: "Neighbours" });

test.beforeEach(async ({ page }) => {
  await offlineBasemap(page);
});

test("AC1: Plan is pitch 0 with flat footprints and the massing still drawn", async ({ page }) => {
  await page.goto("/");
  await tryExample(page);
  await expect(stageState(page)).toHaveAttribute("data-site", "ok");
  await expect(mapEl(page)).toHaveAttribute("data-neighbours-look", "solid");
  await expect(stageState(page)).toHaveAttribute("data-design", /.+/);

  await stage(page).getByRole("button", { name: "Plan", exact: true }).click();
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
  await expect(mapEl(page)).toHaveAttribute("data-pitch", "0.0");
  await expect(mapEl(page)).toHaveAttribute("data-neighbours-look", "flat");
  // Our design is still shown, and Neighbours is a 3D-only control.
  await expect(stageState(page)).toHaveAttribute("data-design", /.+/);
  await expect(neighbours(page)).toBeHidden();
});

test("AC2 + AC3: Neighbours Solid / Ghost / Off in 3D, kept after a refresh", async ({ page }) => {
  await page.goto("/");
  await tryExample(page);
  await expect(stageState(page)).toHaveAttribute("data-site", "ok");
  await expect(neighbours(page).getByRole("button", { name: "Solid" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // PK-102 AC3: Solid is fully opaque, Ghost the see-through 50 % (read from the map's layer).
  await expect(mapEl(page)).toHaveAttribute("data-neighbours-opacity", "1");
  await neighbours(page).getByRole("button", { name: "Ghost" }).click();
  await expect(mapEl(page)).toHaveAttribute("data-neighbours-look", "ghost");
  await expect(mapEl(page)).toHaveAttribute("data-neighbours-opacity", "0.5");
  await neighbours(page).getByRole("button", { name: "Off" }).click();
  await expect(mapEl(page)).toHaveAttribute("data-neighbours-look", "off");
  await neighbours(page).getByRole("button", { name: "Ghost" }).click();
  await expect(mapEl(page)).toHaveAttribute("data-neighbours-look", "ghost");
  // Plan is always flat, whatever the 3D setting; back in 3D the setting returns.
  await stage(page).getByRole("button", { name: "Plan", exact: true }).click();
  await expect(mapEl(page)).toHaveAttribute("data-neighbours-look", "flat");
  await stage(page).getByRole("button", { name: "3D", exact: true }).click();
  await expect(mapEl(page)).toHaveAttribute("data-neighbours-look", "ghost");

  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("bb:session:v1") ?? ""))
    .toContain('"neighbours":"ghost"');
  await page.reload();
  await expect(stageState(page)).toHaveAttribute("data-site", "ok");
  await expect(neighbours(page).getByRole("button", { name: "Ghost" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(mapEl(page)).toHaveAttribute("data-neighbours-look", "ghost");
});

// Stage 8 defect: the north arrow sat on top of "Off" in 3D.
for (const width of [1440, 375]) {
  test(`${String(width)} px: the north arrow sits clear of the Neighbours control`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width > 400 ? 900 : 812 });
    await page.goto("/");
    await tryExample(page);
    const a = await neighbours(page).boundingBox();
    const b = await stage(page).getByRole("img", { name: "North arrow" }).boundingBox();
    if (!a || !b) throw new Error("no box");
    const apart =
      a.x + a.width <= b.x ||
      b.x + b.width <= a.x ||
      a.y + a.height <= b.y ||
      b.y + b.height <= a.y;
    expect(apart).toBe(true);
    // Stage 9: on a narrow stage the control leaves room for the status column (design notes).
    if (width < 768) expect(a.width).toBeLessThanOrEqual(200);
  });
}
