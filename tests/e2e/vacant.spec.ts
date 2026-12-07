import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { emptyCard } from "./example.ts";

// PK-102 (spec 004 §S3 AC1 + AC2): the OSM "possibly vacant" lots stand out over satellite
// imagery (bright amber, solid border) and step aside while a plot is being drawn. The map
// element's `data-lots-look` is read back from the lot layers, so this checks what is drawn.

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const mapEl = (page: Page) => page.locator(".maplibregl-map");
const plotCard = (page: Page) => page.getByRole("region", { name: "Plot" });
/** A 1×1 grey PNG for every Esri imagery tile (the build has a dummy key). */
const TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg==",
  "base64",
);

test.beforeEach(async ({ page }) => {
  await offlineBasemap(page);
  await page.route("https://ibasemaps-api.arcgis.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TILE }),
  );
});

async function showLots(page: Page) {
  await page.goto("/");
  await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
  await stage(page)
    .getByRole("region", { name: "No plot yet" })
    .getByRole("button", { name: "Find an empty lot" })
    .click();
  await expect(mapEl(page)).toHaveAttribute("data-lots", /^[1-9]\d*$/);
  await expect(mapEl(page)).toHaveAttribute("data-lots-look", "map");
}

/** PK-100: with no plot yet, the Empty lots card takes the top-left slot and the "No plot yet"
 * card steps aside. Closing Empty lots keeps the lots on the map and brings back Draw; the
 * drawing toolbar (corner count, Cancel, Confirm plot) then appears in the Plot card. */
async function drawFromEmptyCard(page: Page) {
  await page
    .getByRole("region", { name: "Empty lots" })
    .getByRole("button", { name: "Close empty lots" })
    .click();
  await expect(mapEl(page)).toHaveAttribute("data-lots-look", /^(map|imagery)$/);
  await emptyCard(page).getByRole("button", { name: "Draw a plot" }).click();
}

test("AC1: over Satellite the lots turn high-contrast amber; Map brings the ochre back", async ({
  page,
}) => {
  await showLots(page);
  await stage(page).getByRole("button", { name: "Satellite", exact: true }).click();
  await expect(mapEl(page)).toHaveAttribute("data-base-layer", "satellite");
  await expect(mapEl(page)).toHaveAttribute("data-lots-look", "imagery");
  await stage(page).getByRole("button", { name: "Map", exact: true }).click();
  await expect(mapEl(page)).toHaveAttribute("data-lots-look", "map");
});

test("AC2: the lots hide while drawing and come back on Cancel", async ({ page }) => {
  await showLots(page);
  await stage(page).getByRole("button", { name: "Satellite", exact: true }).click();
  await expect(mapEl(page)).toHaveAttribute("data-lots-look", "imagery");
  await drawFromEmptyCard(page);
  await expect(mapEl(page)).toHaveAttribute("data-lots-look", "hidden");
  await plotCard(page).getByRole("button", { name: "Cancel" }).click();
  // Back as they were before drawing: still over the imagery.
  await expect(mapEl(page)).toHaveAttribute("data-lots-look", "imagery");
});

test("AC2: the lots come back after a drawn plot is confirmed", async ({ page }) => {
  await showLots(page);
  await drawFromEmptyCard(page);
  await expect(mapEl(page)).toHaveAttribute("data-lots-look", "hidden");
  // Three corners around the map's centre (a dashed 4th completes the parallelogram).
  const box = await stage(page).locator(".maplibregl-canvas").boundingBox();
  if (!box) throw new Error("no map canvas");
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  for (const [dx, dy] of [
    [-40, 40],
    [40, 40],
    [40, -40],
  ] as const) {
    await page.mouse.click(cx + dx, cy + dy);
  }
  await expect(plotCard(page).getByText("3 corners")).toBeVisible();
  await plotCard(page).getByRole("button", { name: "Confirm plot" }).click();
  await expect(mapEl(page)).toHaveAttribute("data-lots-look", "map");
});
