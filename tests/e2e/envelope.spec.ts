import { expect, test } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";

// Story 2 (PK-38): the allowed space in 3D. AC1, AC2, AC6, AC7. AC5 (no buildable area) is not
// reachable from a preset until drawing lands (Story 6); it is covered by the domain and UI tests.

const stage = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Map and 3D view" });

test.describe("envelope in 3D", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
  });

  test("AC1: Ratchadamri reads 72 m at the street-side line and 208 m at the back", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
    await expect(stage(page).locator("canvas")).toBeVisible();
    await expect(stage(page).getByText("72 m at the street-side line")).toBeVisible();
    await expect(stage(page).getByText("208 m at the back")).toBeVisible();
    await expect(stage(page).getByText("Ratchadamri Rd")).toBeVisible();
    // 68 m × 68 m inset (6 m on every side).
    await expect(stage(page).locator("[data-envelope-area]")).toHaveAttribute(
      "data-envelope-area",
      "4624",
    );
  });

  test("AC2: the L-shaped preset's envelope follows the L", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Preset").selectOption("l-shaped");
    // 68² − 40² = 3,024 m², give or take the lng/lat projection of the preset.
    const area = Number(
      await stage(page).locator("[data-envelope-area]").getAttribute("data-envelope-area"),
    );
    expect(area).toBeGreaterThan(3_000);
    expect(area).toBeLessThan(3_050);
    await expect(stage(page).getByText("52 m at the street-side line")).toBeVisible();
    await expect(stage(page).getByText("188 m at the back")).toBeVisible();
  });

  test("Plan|3D control and recentre are on the stage", async ({ page }) => {
    await page.goto("/");
    const plan = stage(page).getByRole("button", { name: "Plan" });
    await plan.click();
    await expect(plan).toHaveAttribute("aria-pressed", "true");
    await expect(stage(page).getByRole("button", { name: "Recentre on the plot" })).toBeVisible();
    await expect(stage(page).getByRole("img", { name: "North arrow" })).toBeVisible();
  });

  test("AC6: without WebGL2 the stage says so and the rail keeps working", async ({ page }) => {
    await page.addInitScript(() => {
      const proto = HTMLCanvasElement.prototype;
      const original = Object.getOwnPropertyDescriptor(proto, "getContext")?.value as (
        this: HTMLCanvasElement,
        ...args: unknown[]
      ) => unknown;
      Object.defineProperty(proto, "getContext", {
        value(this: HTMLCanvasElement, id: string, ...rest: unknown[]) {
          return id === "webgl2" ? null : original.apply(this, [id, ...rest]);
        },
      });
    });
    await page.goto("/");
    await expect(stage(page).getByRole("alert")).toHaveText(
      "3D isn't available in this browser. Results are still shown.",
    );
    await page.getByRole("button", { name: "Narrower road" }).click();
    await expect(page.getByRole("region", { name: "Plot" })).toContainText("29 m");
  });

  test("AC7: the map chunk loads after the cut list has rendered", async ({ page }) => {
    const html = await (await page.request.get("/")).text();
    expect(html).not.toMatch(/maplibre/);
    const mapChunk = page.waitForRequest(/\/assets\/maplibre-[^/]+\.js$/);
    await page.goto("/");
    await expect(page.getByRole("list", { name: "The cuts" })).toBeVisible();
    await mapChunk;
  });

  // Stage 8 defects D4 (callout clipped under the north arrow at 375 px) and D2 (chips touching).
  for (const mode of ["3D", "Plan"] as const) {
    test(`callouts stay on the stage, clear of the controls and each other (375 px, ${mode})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto("/");
      await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
      await stage(page).getByRole("button", { name: mode }).click();
      await page.waitForTimeout(800); // camera ease + a few frames of label layout

      type Box = { x: number; y: number; width: number; height: number };
      const box = async (l: import("@playwright/test").Locator): Promise<Box> => {
        const b = await l.boundingBox();
        if (!b) throw new Error("element has no box");
        return b;
      };
      const hit = (a: Box, b: Box) =>
        a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

      const area = await box(stage(page));
      const controls = [
        await box(stage(page).getByRole("group", { name: "View" })),
        await box(stage(page).getByRole("button", { name: "Recentre on the plot" })),
        await box(stage(page).getByRole("img", { name: "North arrow" })),
      ];
      const chips: Box[] = [];
      for (const chip of await stage(page).locator("[data-callout]:visible").all()) {
        chips.push(await box(chip));
      }
      expect(chips.length).toBe(3);
      for (const [i, c] of chips.entries()) {
        expect(c.x).toBeGreaterThanOrEqual(area.x);
        expect(c.y).toBeGreaterThanOrEqual(area.y);
        expect(c.x + c.width).toBeLessThanOrEqual(area.x + area.width);
        expect(c.y + c.height).toBeLessThanOrEqual(area.y + area.height);
        for (const k of controls) expect(hit(c, k)).toBe(false);
        for (const d of chips.slice(i + 1)) expect(hit(c, d)).toBe(false);
      }
    });
  }
});
