import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";
import { withoutGoogleKey } from "./googleMaps.ts";

// PK-65: Map / Satellite (Esri World Imagery) and the Google Maps / Street View link-outs. The
// build has a dummy key (playwright.config.ts); Esri's host is served here, never reached.

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const mapEl = (page: Page) => page.locator(".maplibregl-map");
const ESRI = "https://ibasemaps-api.arcgis.com/**";
/** A 1×1 grey PNG: MapLibre stretches it over the tile. */
const TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg==",
  "base64",
);

async function serveImagery(page: Page, status = 200): Promise<string[]> {
  const urls: string[] = [];
  await page.route(ESRI, (route) => {
    urls.push(route.request().url());
    return status === 200
      ? route.fulfill({ status, contentType: "image/png", body: TILE })
      : route.fulfill({ status, contentType: "application/json", body: '{"error":{"code":498}}' });
  });
  return urls;
}

test.beforeEach(async ({ page }) => {
  await offlineBasemap(page);
});

test("AC1: Satellite shows Esri imagery under the city, credited, and Map hides it again", async ({
  page,
}) => {
  const urls = await serveImagery(page);
  await page.goto("/");
  await tryExample(page);
  await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
  await expect(mapEl(page)).toHaveAttribute("data-base-layer", "map");
  expect(urls).toHaveLength(0); // no imagery is fetched until it is asked for

  await stage(page).getByRole("button", { name: "Satellite", exact: true }).click();
  await expect(mapEl(page)).toHaveAttribute("data-base-layer", "satellite");
  await expect(stage(page).getByText("Powered by Esri", { exact: true })).toBeVisible();
  await expect.poll(() => urls.length).toBeGreaterThan(0);
  expect(urls[0]).toContain("/World_Imagery/MapServer/tile/");
  expect(urls[0]).toContain("token=e2e-dummy-esri-key");

  // Under the city's roads and footprints, the zone layers and the envelope, so they draw over it.
  await expect(mapEl(page)).toHaveAttribute("data-satellite", "under");

  await stage(page).getByRole("button", { name: "Map", exact: true }).click();
  await expect(mapEl(page)).toHaveAttribute("data-base-layer", "map");
  await expect(stage(page).getByText("Powered by Esri", { exact: true })).toHaveCount(0);
});

test("AC1: a refused key goes back to the map and says so; the basemap is not blamed", async ({
  page,
}) => {
  await serveImagery(page, 403);
  await page.goto("/");
  await tryExample(page);
  await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
  await stage(page).getByRole("button", { name: "Satellite", exact: true }).click();
  await expect(
    stage(page).getByRole("status").filter({ hasText: "Satellite imagery is unavailable." }),
  ).toBeVisible();
  await expect(mapEl(page)).toHaveAttribute("data-base-layer", "map");
  await expect(stage(page).getByRole("group", { name: "Base map" })).toHaveCount(0);
  await expect(page.getByText(/could not load/i)).toHaveCount(0);
});

test("AC2: Google Maps and Street View open the plot in a new tab, with no key", async ({
  page,
}) => {
  await withoutGoogleKey(page); // PK-105: with a Maps Embed key they open the preview card instead
  await page.goto("/");
  await tryExample(page);
  const maps = stage(page).getByRole("link", { name: "Open in Google Maps (opens in a new tab)" });
  const street = stage(page).getByRole("link", { name: "Street View (opens in a new tab)" });
  await expect(maps).toHaveAttribute(
    "href",
    /^https:\/\/www\.google\.com\/maps\/@\?api=1&map_action=map&center=13\.74\d+,100\.54\d+&zoom=19&basemap=satellite$/,
  );
  await expect(street).toHaveAttribute(
    "href",
    /^https:\/\/www\.google\.com\/maps\/@\?api=1&map_action=pano&viewpoint=13\.74\d+,100\.54\d+&heading=\d+&pitch=0&fov=90$/,
  );
  for (const link of [maps, street]) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
});
