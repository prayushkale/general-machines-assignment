import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";

// Story 5 (PK-41), T062: the surrounding city loads from the committed snapshot around the
// preset, buildings on the plot are hidden, and the footer counts measured vs estimated heights.
// With the data blocked, the plot, envelope and designs still work and the stage says so.

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const stageState = (page: Page) => stage(page).locator("[data-status]");
const FAILED = "The surrounding city could not load; plot and results still work.";

test.describe("surrounding city", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
  });

  test("AC1–AC3: the city loads around Ratchadamri, the plot's building is hidden, heights are counted", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    await expect(stageState(page)).toHaveAttribute("data-site", "ok");
    // One surveyed building stands on the benchmark plot (site assumed cleared).
    await expect(stageState(page)).toHaveAttribute("data-site-hidden", "1");
    await expect(page.getByRole("contentinfo")).toContainText(
      /Neighbour heights: [\d,]+ from map data, [\d,]+ estimated \(3 storeys × 3\.5 m\)\./,
    );
    await expect(stage(page).getByText("Loading surrounding city…")).toBeHidden();
    await expect(stage(page).getByText(FAILED)).toBeHidden();
  });

  test("AC2: switching preset hides that plot's buildings instead", async ({ page }) => {
    await page.goto("/");
    await expect(stageState(page)).toHaveAttribute("data-site-hidden", "1");
    await page.getByLabel("Preset").selectOption("l-shaped");
    await expect(stageState(page)).toHaveAttribute("data-site-hidden", "25");
  });

  test("AC4: with the site data blocked, results still show with the could-not-load notice", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/data/**", (route) => route.abort());
    await page.goto("/");
    await expect(stage(page).getByText(FAILED)).toBeVisible();
    await expect(stageState(page)).toHaveAttribute("data-site", "unavailable");
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    await expect(stage(page).getByText("72 m at the street-side line")).toBeVisible();
    await expect(page.getByRole("status", { name: "Result" })).toBeVisible();
    await expect(page.getByRole("contentinfo")).not.toContainText("Neighbour heights");
    expect(errors).toEqual([]);
  });

  test("AC4: a data file that fails its schema check gives the same notice", async ({ page }) => {
    await page.route("**/data/site-buildings.geojson", (route) =>
      route.fulfill({ json: { type: "FeatureCollection", features: "not a list" } }),
    );
    await page.goto("/");
    await expect(stage(page).getByText(FAILED)).toBeVisible();
    await expect(page.getByRole("status", { name: "Result" })).toBeVisible();
  });
});
