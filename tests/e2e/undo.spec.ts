import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-60 (spec S6 AC4): undo / redo round-trip of the plot shape: corners, Confirm, a corner drag
// and Clear, with the Plot card buttons and ⌘Z / Ctrl+Z, ⇧⌘Z / Ctrl+Y. Photon is stubbed.

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const stageState = (page: Page) => stage(page).locator("[data-status]");
const plotCard = (page: Page) => page.getByRole("region", { name: "Plot" });
const history = (page: Page) => plotCard(page).getByRole("group", { name: "Plot shape history" });
const SILOM = [100.534, 13.729] as const;

async function stubPhoton(page: Page) {
  await page.route("https://photon.komoot.io/**", (route) =>
    route.fulfill({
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

async function clickMap(page: Page, points: readonly (readonly [number, number])[]) {
  const box = await stage(page).locator(".maplibregl-canvas").boundingBox();
  if (!box) throw new Error("no map canvas");
  for (const [dx, dy] of points) {
    await page.mouse.click(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy);
  }
}

const SQUARE = [
  [-60, -60],
  [60, -60],
  [60, 60],
  [-60, 60],
] as const;

test.describe("undo / redo the plot shape (PK-60)", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
  });

  test("round-trip: corners, Confirm, a drag and Clear undo and redo", async ({ page }) => {
    // Full round-trip takes ~26 s under parallel workers; give it headroom (PK-45 / PK-93).
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stubPhoton(page);
    await page.goto("/");
    await tryExample(page);
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    await plotCard(page).getByRole("combobox", { name: "Search a place" }).fill("Silom");
    await plotCard(page).getByRole("option", { name: /Silom/ }).click();
    await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");

    const card = plotCard(page);
    await card.getByRole("button", { name: "Draw a plot" }).click();
    await clickMap(page, SQUARE);
    await expect(card.getByText("4 corners")).toBeVisible();

    // Buttons: undo a corner, redo it.
    await history(page).getByRole("button", { name: "Undo" }).click();
    await expect(card.getByText("3 corners")).toBeVisible();
    await history(page).getByRole("button", { name: "Redo" }).click();
    await expect(card.getByText("4 corners")).toBeVisible();

    // Keyboard: ⌘Z / Ctrl+Z, then ⇧⌘Z / Ctrl+Shift+Z, then Ctrl+Y.
    await page.locator("body").click({ position: { x: 1, y: 1 } });
    await page.keyboard.press("ControlOrMeta+z");
    await expect(card.getByText("3 corners")).toBeVisible();
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(card.getByText("4 corners")).toBeVisible();

    // Confirm, then undo it back to drawing and redo it.
    await card.getByRole("button", { name: "Confirm plot" }).click();
    await expect(stage(page).getByRole("button", { name: /^Corner \d$/ })).toHaveCount(4);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(card.getByRole("button", { name: "Confirm plot" })).toBeVisible();
    await expect(card.getByText("4 corners")).toBeVisible();
    await page.keyboard.press("Control+y");
    await expect(card.getByRole("button", { name: "Confirm plot" })).toBeHidden();
    await expect(stage(page).getByRole("button", { name: /^Corner \d$/ })).toHaveCount(4);

    // Settle the road width so there is a result to compare.
    await expect(card.getByText("Reading zone…")).toBeHidden();
    await card.getByRole("spinbutton", { name: "Road width (m)" }).fill("12");
    await expect(stageState(page)).toHaveAttribute("data-plot-corners", "4");
    const area = card.getByText(/^[\d,]+ m²$/);
    await expect(area).toBeVisible();
    const before = await area.textContent();
    // The road width gives the drawn plot its first result: its build plays (PK-67) and the
    // camera eases to 3D. Grab a peg once it has landed and the camera is still.
    await expect(stageState(page)).toHaveAttribute("data-build", "ready");
    await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");

    // A drag is one step: undo puts the peg and the area back.
    const peg = stage(page).getByRole("button", { name: "Corner 3" });
    const box = await peg.boundingBox();
    if (!box) throw new Error("no peg");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 60, box.y + 50, { steps: 8 });
    await page.mouse.up();
    await expect(area).not.toHaveText(before ?? "");
    const dragged = await peg.boundingBox();
    await history(page).getByRole("button", { name: "Undo" }).click();
    await expect(area).toHaveText(before ?? "");
    const back = await stage(page).getByRole("button", { name: "Corner 3" }).boundingBox();
    expect(Math.abs((back?.x ?? 0) - box.x)).toBeLessThan(2);
    await history(page).getByRole("button", { name: "Redo" }).click();
    await expect(area).not.toHaveText(before ?? "");
    const redone = await stage(page).getByRole("button", { name: "Corner 3" }).boundingBox();
    expect(Math.abs((redone?.x ?? 0) - (dragged?.x ?? 0))).toBeLessThan(2);

    // Clear (hold to confirm), then undo brings the plot back.
    await card.getByRole("button", { name: "Clear plot" }).click({ delay: 900 });
    await expect(stage(page).getByRole("region", { name: "No plot yet" })).toBeVisible();
    await history(page).getByRole("button", { name: "Undo" }).click();
    await expect(stage(page).getByRole("button", { name: /^Corner \d$/ })).toHaveCount(4);
    await expect(stageState(page)).toHaveAttribute("data-plot-corners", "4");
    expect(errors).toEqual([]);
  });

  test("shortcuts are ignored while typing in the search field", async ({ page }) => {
    await stubPhoton(page);
    await page.goto("/");
    await tryExample(page);
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    // PK-100 AC3: while drawing the card is only the toolbar, so type with a plot confirmed:
    // ⌘Z in the field is the field's own undo, not a plot-shape step.
    const card = plotCard(page);
    await card.getByRole("button", { name: "Draw a plot" }).click();
    await clickMap(page, SQUARE);
    await card.getByRole("button", { name: "Confirm plot" }).click();
    await expect(stage(page).getByRole("button", { name: /^Corner \d$/ })).toHaveCount(4);
    const search = card.getByRole("combobox", { name: "Search a place" });
    await search.fill("Silom");
    await search.press("ControlOrMeta+z");
    await expect(card.getByRole("button", { name: "Confirm plot" })).toHaveCount(0);
    await expect(stage(page).getByRole("button", { name: /^Corner \d$/ })).toHaveCount(4);
  });
});
