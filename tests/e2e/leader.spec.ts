import { expect, test } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-104: hovering a geometric cut row lights its envelope faces and draws a 1 px red leader line
// from the row to the face on the stage; non-geometric rows draw none (AC3, AC4, AC6).

test.describe("cut-row leader line", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
  });

  test("hovering the Setback row draws a leader from the row into the stage", async ({ page }) => {
    await page.goto("/");
    await tryExample(page);
    const stage = page.getByRole("region", { name: "Map and 3D view" });
    await expect(stage.locator("[data-status]")).toHaveAttribute("data-status", "ready");

    const row = page.locator('[data-cut="setback"]');
    await row.hover();
    const leader = page.locator("svg[data-leader]");
    await expect(leader).toHaveAttribute("data-leader", "setback");
    await expect(leader).toHaveCSS("visibility", "visible");
    await expect(leader).toHaveCSS("pointer-events", "none");

    const line = leader.locator("line");
    const rowBox = await row.boundingBox();
    const stageBox = await stage.boundingBox();
    if (!rowBox || !stageBox) throw new Error("no layout");
    await expect
      .poll(async () => Number(await line.getAttribute("x1")))
      .toBeCloseTo(rowBox.x + rowBox.width, 0);
    // The far end lands on the stage.
    const x2 = Number(await line.getAttribute("x2"));
    const y2 = Number(await line.getAttribute("y2"));
    expect(x2).toBeGreaterThan(stageBox.x);
    expect(x2).toBeLessThan(stageBox.x + stageBox.width);
    expect(y2).toBeGreaterThan(stageBox.y);
    expect(y2).toBeLessThan(stageBox.y + stageBox.height);

    // Leaving the row clears it.
    await page.mouse.move(stageBox.x + stageBox.width / 2, stageBox.y + 10);
    await expect(leader).toHaveCount(0);
  });

  test("hovering a non-geometric row draws no leader", async ({ page }) => {
    await page.goto("/");
    await tryExample(page);
    await page.locator('[data-cut="road-frontage"]').hover();
    await expect(page.locator("svg[data-leader]")).toHaveCount(0);
  });

  test("keyboard focus on a geometric row draws the leader; opening its drawer clears it", async ({
    page,
  }) => {
    await page.goto("/");
    await tryExample(page);
    const row = page.locator('[data-cut="height-plane"]');
    await row.focus();
    await expect(page.locator("svg[data-leader]")).toHaveAttribute("data-leader", "height-plane");
    await row.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.locator("svg[data-leader]")).toHaveCount(0);
  });
});
