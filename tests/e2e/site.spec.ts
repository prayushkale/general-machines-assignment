import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// Story 5 (PK-41), T062: the surrounding city loads from the committed snapshot around the
// preset, buildings on the plot are hidden, and the footer counts measured vs estimated heights.
// With the data blocked, the plot, envelope and designs still work and the stage says so.

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const stageState = (page: Page) => stage(page).locator("[data-status]");
const FAILED = "The surrounding city could not load; plot and results still work.";
const OUT_OF_RANGE =
  "The surrounding city data does not reach this plot; plot and results still work.";

function plotLink(plot: [number, number][], center: [number, number]): string {
  const session = {
    v: 1,
    presetId: null,
    plot,
    drawing: null,
    frontageEdge: 0,
    roadWidthM: 18,
    roadWidthSource: "user",
    zoneOverride: null,
    nearStation: true,
    stationByUser: true,
    buildingType: "hotel-retail",
    assumptions: {},
    selectedDesign: "podium-tower",
    showRemoved: true,
    zone: { status: "known", code: "พ.5" },
    roadName: "Sathorn Rd",
    roadNote: "Entered by user",
    view: "3d",
    neighbours: "solid",
    camera: { center, zoom: 16, bearing: 0, pitch: 52 },
  };
  const b64 = Buffer.from(JSON.stringify(session), "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `/#s=${b64}`;
}

test.describe("surrounding city", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
  });

  test("AC1–AC3: the city loads around Ratchadamri, the plot's building is hidden, heights are counted", async ({
    page,
  }) => {
    await page.goto("/");
    await tryExample(page);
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

  test("AC2: with no plot no building is hidden; the example hides its own (PK-57)", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(stageState(page)).toHaveAttribute("data-site", "ok");
    await expect(stageState(page)).toHaveAttribute("data-site-hidden", "0");
    await tryExample(page);
    await expect(stageState(page)).toHaveAttribute("data-site-hidden", "1");
  });

  test("AC4: with the site data blocked, results still show with the could-not-load notice", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/data/**", (route) => route.abort());
    await page.goto("/");
    await tryExample(page);
    await expect(stage(page).getByText(FAILED)).toBeVisible();
    await expect(stageState(page)).toHaveAttribute("data-site", "unavailable");
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    await expect(stage(page).getByText("72 m at the street-side line")).toBeVisible();
    await expect(page.getByRole("status", { name: "Result" })).toBeVisible();
    await expect(page.getByRole("contentinfo")).not.toContainText("Neighbour heights");
    expect(errors).toEqual([]);
  });

  test("375 px: the could-not-load notice leaves Plan|3D and recentre usable, and stacks above the design note", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.route("**/data/**", (route) => route.abort());
    await page.goto("/");
    await tryExample(page);
    const notice = stage(page).getByText(FAILED);
    await expect(notice).toBeVisible();
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    // Real clicks: Playwright refuses if another element would receive them.
    const plan = stage(page).getByRole("button", { name: "Plan" });
    await plan.click({ timeout: 2000 });
    await expect(plan).toHaveAttribute("aria-pressed", "true");
    await stage(page).getByRole("button", { name: "3D" }).click({ timeout: 2000 });
    await stage(page)
      .getByRole("button", { name: "Recentre on the plot" })
      .click({ timeout: 2000 });
    // A failing design's note sits below the notice, not under it (B fails on an 8 m road).
    await page.getByRole("spinbutton", { name: "Road width (m)" }).fill("8");
    await page
      .getByRole("region", { name: "Designs" })
      .getByRole("button", { name: /^B / })
      .click();
    const note = stage(page).getByRole("status").filter({ hasText: "This design fails." });
    await expect(note).toBeVisible();
    const n = await notice.boundingBox();
    const d = await note.boundingBox();
    expect(n && d && d.y >= n.y + n.height).toBe(true);
  });

  test("AC4: a data file that fails its schema check gives the same notice", async ({ page }) => {
    await page.route("**/data/site-buildings.geojson", (route) =>
      route.fulfill({ json: { type: "FeatureCollection", features: "not a list" } }),
    );
    await page.goto("/");
    await tryExample(page);
    await expect(stage(page).getByText(FAILED)).toBeVisible();
    await expect(page.getByRole("status", { name: "Result" })).toBeVisible();
  });

  test("PK-50 AC2: preset plot loads only the preset slice with zero lazy tile requests", async ({
    page,
  }) => {
    const tiles: string[] = [];
    page.on("request", (req) => {
      if (/\/data\/site-buildings-\d+-\d+\.geojson$/.test(req.url())) tiles.push(req.url());
    });
    await page.goto("/");
    await tryExample(page);
    await expect(stageState(page)).toHaveAttribute("data-site", "ok");
    await expect(stageState(page)).toHaveAttribute("data-site-hidden", "1");
    expect(tiles).toEqual([]);
  });

  test("PK-50 AC2 & AC3: a plot in Sathorn (4 km from Ratchadamri, inside พ.5) lazily loads its building tile(s)", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const tiles: string[] = [];
    page.on("request", (req) => {
      if (/\/data\/site-buildings-\d+-\d+\.geojson$/.test(req.url())) tiles.push(req.url());
    });
    const sathornPlot: [number, number][] = [
      [100.5158, 13.7176],
      [100.5164, 13.7176],
      [100.5164, 13.7182],
      [100.5158, 13.7182],
    ];
    await page.goto(plotLink(sathornPlot, [100.5161, 13.7179]));
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    await expect(stageState(page)).toHaveAttribute("data-site", "ok");
    expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.length).toBeLessThanOrEqual(4);
    await expect(page.getByRole("contentinfo")).toContainText(
      /Neighbour heights: [\d,]+ from map data, [\d,]+ estimated \(3 storeys × 3\.5 m\)\./,
    );
    await expect(stage(page).getByText(FAILED)).toBeHidden();
    await expect(stage(page).getByText(OUT_OF_RANGE)).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("PK-50 AC3: a plot outside the พ.5 data extent fetches zero tiles and shows the out-of-range notice", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const tiles: string[] = [];
    page.on("request", (req) => {
      if (/\/data\/site-buildings-\d+-\d+\.geojson$/.test(req.url())) tiles.push(req.url());
    });
    const outsidePlot: [number, number][] = [
      [100.4, 13.85],
      [100.4006, 13.85],
      [100.4006, 13.8506],
      [100.4, 13.8506],
    ];
    await page.goto(plotLink(outsidePlot, [100.4003, 13.8503]));
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    await expect(stageState(page)).toHaveAttribute("data-site", "unavailable");
    await expect(stage(page).getByText(OUT_OF_RANGE)).toBeVisible();
    await expect(page.getByRole("status", { name: "Result" })).toBeVisible();
    expect(tiles).toEqual([]);
    expect(errors).toEqual([]);
  });
});
