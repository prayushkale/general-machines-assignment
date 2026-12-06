import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";

// Story 7 (PK-43), T077: quickstart V2 (30 → 12 → 8 m with no reload and the camera kept) and V5
// (cycle all six building types), plus the assumptions editor and "Recommend one".

const plotCard = (page: Page) => page.getByRole("region", { name: "Plot" });
const stageState = (page: Page) =>
  page.getByRole("region", { name: "Map and 3D view" }).locator("[data-status]");
const cuts = (page: Page) => page.getByRole("list", { name: "The cuts" });
const result = (page: Page) => page.getByRole("status", { name: "Result" });

/** A marker on `window`: a reload would drop it. */
async function markPage(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { __noReload: boolean }).__noReload = true;
  });
}
const stillSamePage = (page: Page) =>
  page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload === true);

async function settledCameraMoves(page: Page): Promise<string | null> {
  await expect(stageState(page)).toHaveAttribute("data-camera-idle", "true");
  return stageState(page).getAttribute("data-camera-moves");
}

async function setRoad(page: Page, metres: number) {
  const width = plotCard(page).getByRole("spinbutton", { name: "Road width (m)" });
  await width.fill(String(metres));
  await expect(width).toHaveValue(String(metres));
}

test.describe("live what-if", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
    await page.goto("/");
    await expect(result(page)).toContainText("64,000 m²");
  });

  test("V2: 30 → 12 → 8 m updates every output, with no reload and the camera kept", async ({
    page,
  }) => {
    await markPage(page);
    const moves = await settledCameraMoves(page);
    const cap = cuts(page).getByRole("button", { name: /Floor-area cap/ });
    const height = cuts(page).getByRole("button", { name: /Height plane/ });

    await setRoad(page, 12);
    await expect(cap).toContainText("30,000 m²");
    await expect(cap).toContainText("MR 33 ข้อ 2");
    await expect(height).toContainText("36 m");
    await expect(result(page)).toContainText("30,000 m²");

    await setRoad(page, 8);
    await expect(result(page)).toContainText("under 10,000 m²");
    // The plane (2 × the 8 m road + setback) is lower than the 23 m low-rise line here.
    await expect(result(page)).toContainText("up to 20 m at the street");
    // The checklist says why: the road is under 10 m.
    await page
      .getByRole("button", { name: /checklist/i })
      .first()
      .click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toContainText("The 8 m road is under 10 m (MR 33 ข้อ 2)");
    await page.keyboard.press("Escape");

    expect(await stillSamePage(page)).toBe(true);
    expect(await settledCameraMoves(page)).toBe(moves);
  });

  test("V5: all six building types update the outputs; Recommend one names a type", async ({
    page,
  }) => {
    await markPage(page);
    const moves = await settledCameraMoves(page);
    const types = plotCard(page).getByRole("group", { name: "Building type" });
    const open = cuts(page).getByRole("button", { name: /Open space/ });

    await types.getByRole("radio", { name: "Residential condominium" }).check();
    // Housing keeps 30 % of the land open (MR 33 ข้อ 6 / BMA ข้อ 52) instead of 10 %.
    await expect(open).toContainText("1,920 m²");
    for (const name of [
      "Office over retail",
      "Hotel with retail below",
      "Retail and leisure",
      "Mixed use",
    ]) {
      await types.getByRole("radio", { name }).check();
      await expect(types.getByRole("radio", { name })).toBeChecked();
      await expect(result(page)).toContainText("64,000 m²");
    }

    await types.getByRole("radio", { name: "Recommend one" }).check();
    const line = plotCard(page).getByRole("status", { name: "Recommendation" });
    await expect(line).toContainText("allows the most floor area here");
    await expect(line).not.toContainText(/฿|baht|\$|price|cost|profit/i);

    expect(await stillSamePage(page)).toBe(true);
    expect(await settledCameraMoves(page)).toBe(moves);
  });

  test("assumptions: an in-range edit updates the designs; an out-of-range one is refused", async ({
    page,
  }) => {
    await plotCard(page)
      .getByRole("group", { name: "Building type" })
      .getByRole("radio", { name: "Residential condominium" })
      .check();
    const dock = page.getByRole("region", { name: /designs/i });
    const before = await dock.innerText();

    await page.getByText(/^Assumptions \(\d+\)$/).click();
    await page.getByRole("button", { name: "Edit assumptions" }).click();
    const editor = page.getByRole("dialog", { name: "Edit assumptions" });
    const unit = editor.getByRole("spinbutton", { name: "Average condo unit" });
    await unit.fill("90");
    await expect.poll(() => dock.innerText()).not.toBe(before);

    const efficiency = editor.getByRole("spinbutton", { name: "Efficiency (net ÷ gross)" });
    await efficiency.fill("0");
    await expect(efficiency).toHaveAttribute("aria-invalid", "true");
    await expect(editor).toContainText("Efficiency (net ÷ gross) must be 40–95 %");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("list", { name: "Assumptions" })).toContainText(
      "efficiency 75 %, condo unit 90 m²",
    );
  });
});
