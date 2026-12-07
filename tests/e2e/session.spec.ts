import { expect, test } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { emptyCard, emptyCardSettled, tryExample } from "./example.ts";

// PK-58: the session survives a refresh; corrupted data starts empty; "Start over" clears it.
const KEY = "bb:session:v1";
const stage = (page: import("@playwright/test").Page) => page.locator("[data-status]");

test.beforeEach(async ({ page }) => {
  await offlineBasemap(page);
});

test("a refresh restores the plot, settings, view and camera; Start over clears them", async ({
  page,
}) => {
  await page.goto("/");
  await tryExample(page);
  const plot = page.getByRole("region", { name: "Plot", exact: true });
  await plot.getByLabel("Road width (m)").fill("18");
  await plot.getByLabel("Road width (m)").press("Enter");
  await plot.getByRole("radio", { name: "Residential condominium" }).check();
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await expect(stage(page)).toHaveAttribute("data-view", "plan");
  await expect(stage(page)).toHaveAttribute("data-camera-idle", "true");
  // Wait for the debounced save to carry the latest change.
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k) ?? "", KEY))
    .toContain('"view":"plan"');
  const saved = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY)) ?? "{}") as {
    camera: { zoom: number };
  };

  await page.reload();
  await expect(plot.getByLabel("Road width (m)")).toHaveValue("18");
  await expect(plot.getByRole("radio", { name: "Residential condominium" })).toBeChecked();
  await expect(stage(page)).toHaveAttribute("data-view", "plan");
  await expect(stage(page)).toHaveAttribute("data-plot-corners", "4");
  await expect(stage(page)).toHaveAttribute("data-camera-idle", "true");
  const after = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY)) ?? "{}") as {
    camera: { zoom: number };
  };
  expect(after.camera.zoom).toBeCloseTo(saved.camera.zoom, 3);

  // Start over: asked inline, then everything goes.
  await page.getByRole("button", { name: "Start over" }).click();
  await page
    .getByRole("group", { name: "Start over?" })
    .getByRole("button", { name: "Clear all" })
    .click();
  await expect(page.getByRole("region", { name: "No plot yet" })).toBeVisible();
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  await page.reload();
  await expect(page.getByRole("region", { name: "No plot yet" })).toBeVisible();
  // PK-100 AC1: with nothing to edit, the Plot card waits for a plot. (PK-101's "Recommend one"
  // default is covered by its store tests and by the designs spec once the example loads.)
  await expect(plot).toHaveCount(0);
});

test("a corrupted saved session is ignored: the app starts empty", async ({ page }) => {
  await page.addInitScript((k) => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem(k, '{"v":1,"plot":[[1,"x"]]}');
      sessionStorage.setItem("seeded", "1");
    }
  }, KEY);
  await page.goto("/");
  await expect(page.getByRole("region", { name: "No plot yet" })).toBeVisible();
  // PK-100 AC1: a blank start, so only the "No plot yet" card; no Plot card yet.
  await expect(page.getByRole("region", { name: "Plot", exact: true })).toHaveCount(0);
});

test("a drawn plot comes back after a refresh with its road edge and width", async ({ page }) => {
  await page.goto("/");
  const plot = page.getByRole("region", { name: "Plot", exact: true });
  await expect(stage(page)).toHaveAttribute("data-status", "ready");
  // PK-100 AC1: on a first load, drawing starts from the "No plot yet" card.
  await emptyCardSettled(page);
  await emptyCard(page).getByRole("button", { name: "Draw a plot" }).click();
  const box = await stage(page).locator(".maplibregl-canvas").boundingBox();
  if (!box) throw new Error("no map canvas");
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  for (const [dx, dy] of [
    [-60, -60],
    [60, -60],
    [60, 60],
    [-60, 60],
  ] as const)
    await page.mouse.click(cx + dx, cy + dy);
  await plot.getByRole("button", { name: "Confirm plot" }).click();
  // The road suggestion sets the edge: wait for it, so the user's choice below is the last word.
  await expect(plot.getByText("Reading zone…")).toBeHidden();
  await expect(plot.getByText("Reading the road…")).toBeHidden();
  const width = plot.getByRole("spinbutton", { name: "Road width (m)" });
  await width.fill("14");
  await width.press("Enter");
  const saved = () =>
    page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k) ?? "{}") as Record<string, unknown>,
      KEY,
    );
  await expect.poll(async () => (await saved())["roadWidthM"]).toBe(14);
  const suggested = (await saved())["frontageEdge"];
  await plot.getByRole("button", { name: "Next edge" }).click();
  await expect.poll(async () => (await saved())["frontageEdge"]).not.toBe(suggested);
  await expect(stage(page)).toHaveAttribute("data-plot-corners", "4");
  const edge = await stage(page).getAttribute("data-frontage-edge");
  const area = await stage(page).getAttribute("data-envelope-area");

  await page.reload();
  await expect(width).toHaveValue("14");
  await expect(stage(page)).toHaveAttribute("data-plot-corners", "4");
  await expect(stage(page)).toHaveAttribute("data-frontage-edge", edge ?? "");
  await expect(stage(page)).toHaveAttribute("data-envelope-area", area ?? "");
  await expect(page.getByRole("region", { name: "No plot yet" })).toBeHidden();
});
