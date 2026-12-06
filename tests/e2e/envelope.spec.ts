import { expect, test } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";

// Story 2 (PK-38): the allowed space in 3D. AC1, AC2, AC6, AC7, plus the load-failed and
// context-lost stage states. AC5 (no buildable area) is not reachable from a preset until drawing
// lands (Story 6); it is covered by the domain and UI tests.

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
    // 68² − 40² = 3,024 m², give or take the lng/lat projection of the preset. The result lands
    // on the next frame, so poll for the L's own value: the previous preset's 4,624 m² already
    // passes "> 3,000", so polling on that alone raced the update.
    await expect
      .poll(async () =>
        Number(
          await stage(page).locator("[data-envelope-area]").getAttribute("data-envelope-area"),
        ),
      )
      .toBeLessThan(3_050);
    const area = Number(
      await stage(page).locator("[data-envelope-area]").getAttribute("data-envelope-area"),
    );
    expect(area).toBeGreaterThan(3_000);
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
    await expect(page.getByRole("spinbutton", { name: "Road width (m)" })).toHaveValue("29");
  });

  test("AC7: the map chunk loads after the cut list has rendered", async ({ page }) => {
    const html = await (await page.request.get("/")).text();
    expect(html).not.toMatch(/maplibre/);
    // Note the moment the (non-skeleton) cut list first appears in the DOM.
    await page.addInitScript(() => {
      const w = window as unknown as { __cutListAt?: number };
      new MutationObserver((_, observer) => {
        if (document.querySelector('ol[aria-label="The cuts"]:not([aria-busy])')) {
          w.__cutListAt = performance.now();
          observer.disconnect();
        }
      }).observe(document, { childList: true, subtree: true });
    });
    const mapChunk = page.waitForRequest(/\/assets\/maplibre-[^/]+\.js$/);
    await page.goto("/");
    await expect(page.getByRole("list", { name: "The cuts" })).toBeVisible();
    await mapChunk;
    // A resource-timing entry appears once the response has finished.
    const chunkStart = async () =>
      page.evaluate(
        () =>
          performance
            .getEntriesByType("resource")
            .find((e) => /\/assets\/maplibre-[^/]+\.js$/.test(e.name))?.startTime ?? null,
      );
    await expect.poll(chunkStart).not.toBeNull();
    const cutListAt = await page.evaluate(
      () => (window as unknown as { __cutListAt?: number }).__cutListAt ?? null,
    );
    expect(cutListAt).not.toBeNull();
    expect(await chunkStart()).toBeGreaterThan(cutListAt as number);
  });

  test("a map chunk that fails to load says so and offers a reload; the rail still works", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.route(/\/assets\/maplibre-[^/]+\.js$/, (route) => route.abort());
    await page.goto("/");
    await expect(stage(page).getByRole("alert")).toContainText("The 3D view could not load.");
    await expect(stage(page).getByRole("button", { name: "Reload" })).toBeVisible();
    await expect(stage(page).getByText(/isn't available in this browser/)).toHaveCount(0);
    expect(errors.length).toBeGreaterThan(0); // logged, not swallowed
    await page.getByRole("button", { name: "Narrower road" }).click();
    await expect(page.getByRole("spinbutton", { name: "Road width (m)" })).toHaveValue("29");
  });

  test("a lost WebGL context pauses the stage, the rail keeps working, and it comes back", async ({
    page,
  }) => {
    await page.goto("/");
    const status = stage(page).locator("[data-status]");
    await expect(status).toHaveAttribute("data-status", "ready");
    await expect(stage(page).getByText("72 m at the street-side line")).toBeVisible();
    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>(".maplibregl-canvas");
      const ext = canvas?.getContext("webgl2")?.getExtension("WEBGL_lose_context");
      if (!ext) throw new Error("WEBGL_lose_context is not available");
      (window as unknown as { __lose: WEBGL_lose_context }).__lose = ext;
      ext.loseContext();
    });
    await expect(status).toHaveAttribute("data-status", "context-lost");
    await expect(stage(page).getByRole("status")).toHaveText("3D view paused; restoring…");
    await expect(stage(page).getByText(/isn't available in this browser/)).toHaveCount(0);
    await page.getByRole("button", { name: "Narrower road" }).click();
    await expect(page.getByRole("spinbutton", { name: "Road width (m)" })).toHaveValue("29");

    await page.evaluate(() => {
      (window as unknown as { __lose: WEBGL_lose_context }).__lose.restoreContext();
    });
    await expect(status).toHaveAttribute("data-status", "ready");
    await expect(stage(page).getByText("3D view paused; restoring…")).toHaveCount(0);
    // The callouts return, with the narrower road's heights (29 m: 2 × (29 + 6) = 70 m).
    await expect(stage(page).getByText("70 m at the street-side line")).toBeVisible();
    // ...and are laid out again (not left at the stage's top-left corner).
    const area = await stage(page).boundingBox();
    await expect
      .poll(
        async () => (await stage(page).getByText("70 m at the street-side line").boundingBox())?.x,
      )
      .toBeGreaterThan((area?.x ?? 0) + 40);
    await expect(stage(page).locator("canvas")).toBeVisible();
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
      // The map reports idle once the camera has stopped and the last frame (and label layout)
      // is drawn.
      await expect(stage(page).locator("[data-status]")).toHaveAttribute(
        "data-camera-idle",
        "true",
      );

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
      // Street line, back line, the selected design's floors-and-height label (Story 3), road.
      expect(chips.length).toBe(4);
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
