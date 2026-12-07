import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { stubGoogleEmbed, withoutGoogleKey } from "./googleMaps.ts";

// PK-106 (spec 004 §S7): the hidden Empty-Lots Review. `?review-lots=1` opens it (AC1); each lot
// is flown to on Satellite with Google's preview beside the controls (AC2); Y / N / S / Backspace
// triage, counts, the filter and a reload that keeps every decision (AC3); and the export of the
// Free lots (AC4).

// The lots the app ships with: the count and ids follow whatever `pnpm lots:apply` last wrote.
const LOTS = (
  JSON.parse(readFileSync("public/data/vacant-lots.geojson", "utf8")) as {
    features: { properties: { id: number } }[];
  }
).features.map((f) => f.properties.id);
const N = LOTS.length;

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const mapEl = (page: Page) => page.locator(".maplibregl-map");
const panel = (page: Page) => page.getByRole("region", { name: "Empty-lots review" });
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

async function openReview(page: Page) {
  await page.goto("/?review-lots=1");
  await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
  await expect(panel(page)).toContainText(`Lot 1 of ${String(N)}`);
  // AC1: it stands in for the normal "No plot yet" card rather than piling on top of it.
  await expect(stage(page).getByRole("region", { name: "No plot yet" })).toHaveCount(0);
}

test("AC1: the review only appears with ?review-lots=1", async ({ page }) => {
  await page.goto("/");
  await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
  await expect(stage(page).getByRole("region", { name: "No plot yet" })).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
});

test("AC2: each lot is flown to on Satellite, with the Google preview beside the controls", async ({
  page,
}) => {
  const embeds = await stubGoogleEmbed(page);
  await openReview(page);
  await expect(mapEl(page)).toHaveAttribute("data-base-layer", "satellite");
  await expect(mapEl(page)).toHaveAttribute("data-selected-lot", "1");
  await expect(panel(page).locator("iframe")).toHaveAttribute("src", /\/maps\/embed\/v1\/view/);
  await expect.poll(() => embeds.length).toBeGreaterThan(0);
  await page.keyboard.press("s");
  await expect(mapEl(page)).toHaveAttribute("data-selected-lot", "2");
  await panel(page).getByRole("button", { name: "Street View" }).click();
  await expect(panel(page).locator("iframe")).toHaveAttribute(
    "src",
    /\/maps\/embed\/v1\/streetview/,
  );
});

test("AC2: without a Maps key the preview is two new-tab links", async ({ page }) => {
  await withoutGoogleKey(page);
  await openReview(page);
  await expect(panel(page).locator("iframe")).toHaveCount(0);
  await expect(
    panel(page).getByRole("link", { name: "Open in Google Maps (opens in a new tab)" }),
  ).toHaveAttribute("href", /basemap=satellite/);
});

test("AC3 + AC4: triage by key, survive a reload, filter, and export the Free lots", async ({
  page,
}) => {
  await stubGoogleEmbed(page);
  await openReview(page);
  const counts = panel(page).getByText(new RegExp(`^Reviewed \\d+ / ${String(N)}`));
  await page.keyboard.press("y");
  await page.keyboard.press("n");
  await page.keyboard.press("s");
  await page.keyboard.press("y");
  await expect(counts).toHaveText(`Reviewed 4 / ${String(N)} · 2 free · 1 not free · 1 skipped`);
  await page.keyboard.press("Backspace");
  await expect(counts).toHaveText(`Reviewed 3 / ${String(N)} · 1 free · 1 not free · 1 skipped`);
  await expect(panel(page)).toContainText(`Lot 4 of ${String(N)}`);
  await page.keyboard.press("y");

  // Decisions are in localStorage at once, so a reload picks up where it left off.
  await page.reload();
  await expect(counts).toHaveText(`Reviewed 4 / ${String(N)} · 2 free · 1 not free · 1 skipped`);
  await expect(panel(page)).toContainText(`Lot 5 of ${String(N)}`);

  await panel(page).getByRole("button", { name: "Not free", exact: true }).click();
  await expect(panel(page)).toContainText(`Lot 2 of ${String(N)}`);
  await expect(panel(page)).toContainText("marked Not free");

  const download = page.waitForEvent("download");
  await panel(page).getByRole("button", { name: "Export verified lots (GeoJSON)" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^vacant-lots-reviewed-\d{4}-\d{2}-\d{2}\.geojson$/);
  const out = JSON.parse(readFileSync(await file.path(), "utf8")) as {
    type: string;
    features: { properties: { id: number } }[];
    verifiedAt: string;
  };
  expect(out.type).toBe("FeatureCollection");
  expect(out.features.map((f) => f.properties.id)).toEqual([LOTS[0], LOTS[3]]);
  expect(Number.isNaN(Date.parse(out.verifiedAt))).toBe(false);
});
