import { expect, test } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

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
    .getByRole("button", { name: "Clear everything" })
    .click();
  await expect(page.getByRole("region", { name: "No plot yet" })).toBeVisible();
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  await page.reload();
  await expect(page.getByRole("region", { name: "No plot yet" })).toBeVisible();
  await expect(plot.getByRole("radio", { name: "Hotel with retail below" })).toBeChecked();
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
  await expect(page.getByRole("region", { name: "Plot", exact: true })).toBeVisible();
});
