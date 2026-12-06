import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// Story 6 (PK-42), T070, quickstart V3: search Silom, draw an L, see its area, zone and road edge,
// and the envelope follows the L. Crossing edges and the 2-corner case explain themselves.
// Photon is stubbed: E2E never depends on a third-party host.

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const stageState = (page: Page) => stage(page).locator("[data-status]");
const plotCard = (page: Page) => page.getByRole("region", { name: "Plot" });
/** Silom Road near Sala Daeng: inside the committed snapshot's extent. */
const SILOM = [100.534, 13.729] as const;

async function stubPhoton(page: Page, fail = false) {
  await page.route("https://photon.komoot.io/**", (route) =>
    fail
      ? route.abort()
      : route.fulfill({
          json: {
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                geometry: { type: "Point", coordinates: SILOM },
                properties: { name: "Silom", city: "Bangkok", country: "Thailand" },
              },
            ],
          },
        }),
  );
}

/** Click the map at offsets (CSS px) from its centre. */
async function clickMap(page: Page, points: readonly (readonly [number, number])[]) {
  const box = await stage(page).locator(".maplibregl-canvas").boundingBox();
  if (!box) throw new Error("no map canvas");
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  for (const [dx, dy] of points) await page.mouse.click(cx + dx, cy + dy);
}

/** An L: 120 px square with its top-right quarter cut away (about 140 m across at zoom 17). */
const L_SHAPE = [
  [-60, -60],
  [0, -60],
  [0, 0],
  [60, 0],
  [60, 60],
  [-60, 60],
] as const;

async function searchSilom(page: Page) {
  await plotCard(page).getByRole("combobox", { name: "Search a place" }).fill("Silom");
  await plotCard(page).getByRole("option", { name: /Silom/ }).click();
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
}

async function drawL(page: Page) {
  await plotCard(page).getByRole("button", { name: "Draw a plot" }).click();
  await clickMap(page, L_SHAPE);
  await expect(plotCard(page).getByText("6 corners")).toBeVisible();
  await plotCard(page).getByRole("button", { name: "Confirm plot" }).click();
}

/** Results wait for a width. In the committed road data the L's suggested road (Thaniya Road)
 * has no lane count, so the field stays empty with its source note (AC2, AC6): type one. */
async function settleRoad(page: Page) {
  const card = plotCard(page);
  await expect(card.getByText("Reading zone…")).toBeHidden();
  await expect(card.getByText("No width in the map data; enter the right-of-way")).toBeVisible();
  const width = card.getByRole("spinbutton", { name: "Road width (m)" });
  await expect(width).toHaveValue("");
  await width.fill("12");
}

test.describe("draw your own plot", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
  });

  test("V3: search Silom, draw an L; area, zone and road edge show and the envelope follows", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stubPhoton(page);
    await page.goto("/");
    await tryExample(page);
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    const benchmarkArea = await stageState(page).getAttribute("data-envelope-area");

    await searchSilom(page);
    await drawL(page);
    await settleRoad(page);

    const card = plotCard(page);
    // Area in m² and rai-ngan-wah (AC1).
    await expect(card.getByText(/^[\d,]+ m²$/)).toBeVisible();
    await expect(card.getByText(/^\d+ rai \d ngan \d+ wah$/)).toBeVisible();
    // Zone from the BMA map, with the override control (AC2).
    await expect(card.getByText("From the BMA zone map (Comprehensive Plan 2556).")).toBeVisible();
    await expect(card.getByRole("combobox", { name: "Zone rules" })).toBeVisible();
    // A suggested road edge on a 6-corner plot.
    const edge = card.getByText(/^Edge [1-6] of 6$/);
    await expect(edge).toBeVisible();
    // The envelope is the L's (all 6 corners), not the benchmark's, and pegs mark the corners.
    await expect(stageState(page)).toHaveAttribute("data-plot-corners", "6");
    await expect(stageState(page)).not.toHaveAttribute("data-envelope-area", benchmarkArea ?? "");
    await expect(stage(page).getByRole("button", { name: /^Corner \d$/ })).toHaveCount(6);
    // Another edge can be picked (AC2): the picker moves on and the shown envelope is recomputed
    // against the new road edge. (Its ground area can stay the same: every edge of this L gets
    // the same setback; the street-side height plane is what moves.)
    const edgeBefore = await edge.textContent();
    const frontageBefore = await stageState(page).getAttribute("data-frontage-edge");
    await card.getByRole("button", { name: "Next edge" }).click();
    await expect(card.getByText(/^Edge [1-6] of 6$/)).not.toHaveText(edgeBefore ?? "");
    await expect(stageState(page)).not.toHaveAttribute("data-frontage-edge", frontageBefore ?? "");
    await expect(page.getByRole("status", { name: "Result" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("AC4: dragging a corner across another edge shows the fix and keeps the result, out of date", async ({
    page,
  }) => {
    await stubPhoton(page);
    await page.goto("/");
    await tryExample(page);
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    await searchSilom(page);
    await drawL(page);
    await settleRoad(page);
    await expect(page.getByRole("status", { name: "Result" })).toBeVisible();

    // Drag the inner corner (corner 3, at the centre) out past the left edge.
    const peg = stage(page).getByRole("button", { name: "Corner 3" });
    const box = await peg.boundingBox();
    if (!box) throw new Error("no peg");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x - 140, box.y + 30, { steps: 8 });
    await page.mouse.up();

    await expect(plotCard(page).getByRole("status", { name: "Plot shape" })).toContainText(
      "Plot edges cross; drag a corner to fix",
    );
    await expect(page.getByText("Out of date: fix the plot to update").first()).toBeVisible();
    // The last result stays on screen while out of date, and (Stage 8 defect D2) the Result line
    // stays in view while the rail scrolls back up to the Plot card: checked by what the user
    // sees, not by computed CSS on a parent found by XPath.
    const result = page.getByRole("status", { name: "Result" });
    await expect(result).toBeVisible();
    await plotCard(page).getByRole("combobox", { name: "Search a place" }).scrollIntoViewIfNeeded();
    await expect(result).toBeInViewport();
  });

  test("PK-59 AC2/AC3: 3 clicks + Confirm make a 4-corner parallelogram; its area matches 4 clicks", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stubPhoton(page);
    await page.goto("/");
    await tryExample(page);
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    await searchSilom(page);
    const card = plotCard(page);
    const area = card.getByText(/^[\d,]+ m²$/);
    const m2 = async () => Number((await area.textContent())?.replace(/[^\d]/g, ""));
    // A slanted parallelogram, 120 px wide, its top edge shifted 40 px right.
    const [a, b, c, d] = [
      [-80, 60],
      [40, 60],
      [80, -60],
      [-40, -60],
    ] as const;

    await card.getByRole("button", { name: "Draw a plot" }).click();
    await clickMap(page, [a, b, c]);
    await expect(card.getByText("3 corners")).toBeVisible();
    await expect(card.getByText(/dashed 4th corner completes a parallelogram/)).toBeVisible();
    await card.getByRole("button", { name: "Confirm plot" }).click();
    await expect(stage(page).getByRole("button", { name: /^Corner \d$/ })).toHaveCount(4);
    await expect(area).toBeVisible();
    const fromThree = await m2();

    await card.getByRole("button", { name: "Draw a new plot" }).click();
    await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
    await clickMap(page, [a, b, c, d]);
    await expect(card.getByText("4 corners")).toBeVisible();
    await card.getByRole("button", { name: "Confirm plot" }).click();
    await expect(stage(page).getByRole("button", { name: /^Corner \d$/ })).toHaveCount(4);
    await expect(area).toBeVisible();
    const fromFour = await m2();

    expect(fromThree).toBeGreaterThan(1000);
    // Same shape: D computed in metres vs D clicked on screen agree to well under 1 %.
    expect(Math.abs(fromThree - fromFour) / fromFour).toBeLessThan(0.01);
    expect(errors).toEqual([]);
  });

  test("the 'Best on a laptop' note shows below 768 px only (DESIGN §6, Stage 8 defect D5)", async ({
    page,
  }) => {
    const note = plotCard(page).getByText("Best on a laptop: drawing a plot needs a mouse");
    await page.goto("/");
    await expect(note).toBeHidden();
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(note).toBeVisible();
  });

  test("AC5: with 2 corners Confirm is disabled and says to add at least 3", async ({ page }) => {
    await page.goto("/");
    await tryExample(page);
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    await plotCard(page).getByRole("button", { name: "Draw a plot" }).click();
    await clickMap(page, L_SHAPE.slice(0, 2));
    await expect(plotCard(page).getByText("2 corners")).toBeVisible();
    await expect(plotCard(page).getByText("Add at least 3 corners")).toBeVisible();
    await expect(plotCard(page).getByRole("button", { name: "Confirm plot" })).toBeDisabled();
    // Cancel brings the benchmark back.
    await plotCard(page).getByRole("button", { name: "Cancel" }).click();
    await expect(stage(page).getByText("72 m at the street-side line")).toBeVisible();
  });

  test("PK-57 AC1/AC2: first load has no plot, top-down, and offers the example and Draw a plot", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    const empty = stage(page).getByRole("region", { name: "No plot yet" });
    await expect(
      empty.getByText("Click the corners of your plot, or try the example."),
    ).toBeVisible();
    await expect(empty.getByRole("button")).toHaveText([
      "Draw a plot",
      "Try the Ratchadamri example",
      // PK-64: an OSM "possibly vacant" lot as the plot.
      "Find an empty lot",
    ]);
    await expect(stageState(page)).not.toHaveAttribute("data-plot-corners", /.+/);
    await expect(plotCard(page).getByRole("combobox", { name: "Preset" })).toHaveCount(0);
    // Top-down (Plan); there is no Plan|3D control without a plot.
    await expect(stageState(page)).toHaveAttribute("data-view", "plan");
    await empty.getByRole("button", { name: "Try the Ratchadamri example" }).click();
    await expect(stage(page).getByText("72 m at the street-side line")).toBeVisible();
    await expect(stageState(page)).toHaveAttribute("data-view", "3d");
    await expect(stage(page).getByRole("button", { name: "3D" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("AC3: a failed search says so; clearing the plot shows the empty stage", async ({
    page,
  }) => {
    await stubPhoton(page, true);
    await page.goto("/");
    await tryExample(page);
    await plotCard(page).getByRole("combobox", { name: "Search a place" }).fill("Silom");
    await expect(
      plotCard(page).getByText("Search unavailable, try the example or pan the map"),
    ).toBeVisible();

    // Clear plot is hold-to-confirm for a pointer (PK-54 pick #6): hold past 650 ms.
    await plotCard(page).getByRole("button", { name: "Clear plot" }).click({ delay: 900 });
    const empty = stage(page).getByRole("region", { name: "No plot yet" });
    await expect(
      empty.getByText("Click the corners of your plot, or try the example."),
    ).toBeVisible();
    await empty.getByRole("button", { name: "Try the Ratchadamri example" }).click();
    await expect(stage(page).getByText("72 m at the street-side line")).toBeVisible();
  });
});
