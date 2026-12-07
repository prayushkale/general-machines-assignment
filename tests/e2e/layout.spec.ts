import { expect, test, type Page } from "@playwright/test";
import { emptyCard, emptyCardSettled, tryExample } from "./example.ts";

// PK-100 (spec 004 §S1): the layout overhaul. First load acts only through the "No plot yet"
// card; the Plot card floats on the stage and folds to a summary pill; the rail is The Cuts;
// drawers are wider; Sources has one Official copy per document; nothing scrolls sideways.

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const stageState = (page: Page) => stage(page).locator("[data-status]");
const plotCard = (page: Page) => page.getByRole("region", { name: "Plot", exact: true });
const rail = (page: Page) => page.getByRole("complementary", { name: "The cuts" });

async function noSideScroll(page: Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBe(0);
}

test.describe("PK-100 layout", () => {
  test("AC1: first load offers Draw, example, empty lot and Search only in the welcome card", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(stageState(page)).toHaveAttribute("data-status", "ready");
    const card = emptyCard(page);
    await expect(card.getByRole("combobox", { name: "Search a place" })).toBeVisible();
    for (const name of ["Draw a plot", "Try the Ratchadamri example", "Find an empty lot"]) {
      await expect(page.getByRole("button", { name })).toHaveCount(1);
      await expect(card.getByRole("button", { name })).toBeVisible();
    }
    await expect(page.getByRole("combobox", { name: "Search a place" })).toHaveCount(1);
    // No rail and no Plot panel until there is a plot or drawing starts.
    await expect(rail(page)).toBeHidden();
    await expect(plotCard(page)).toHaveCount(0);

    await emptyCardSettled(page);
    await card.getByRole("button", { name: "Draw a plot" }).click();
    await expect(rail(page)).toBeVisible();
    await expect(plotCard(page).getByRole("group", { name: "Drawing" })).toBeVisible();
  });

  test("AC2: the Plot card floats on the stage, folds to a pill, and shares its slot with Empty lots", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await tryExample(page);
    await expect(stage(page).getByText("72 m at the street-side line")).toBeVisible();

    // On the stage, top-left; the rail holds The Cuts and the Result line, both in view.
    const stageBox = await stage(page).boundingBox();
    const cardBox = await plotCard(page).boundingBox();
    if (!stageBox || !cardBox) throw new Error("no boxes");
    expect(cardBox.x - stageBox.x).toBeLessThan(40);
    expect(cardBox.y - stageBox.y).toBeLessThan(40);
    await expect(rail(page).getByRole("list", { name: "The cuts" })).toBeInViewport();
    await expect(rail(page).getByText("Show what the law removes")).toBeInViewport();
    await expect(rail(page).getByRole("combobox", { name: "Zone rules" })).toHaveCount(0);

    // Folds to one line and back.
    await plotCard(page).getByRole("button", { name: "Collapse plot settings" }).click();
    const pill = stage(page).getByRole("button", { name: /Edit plot$/ });
    await expect(pill).toHaveText(/6,400 m² · พ\.5 · 30 m road/);
    await expect(plotCard(page)).toHaveCount(0);
    await pill.click();
    await expect(plotCard(page)).toBeVisible();

    // Opening Empty lots takes the slot; closing it gives it back.
    await plotCard(page).getByRole("button", { name: "Find an empty lot" }).click();
    await expect(page.getByRole("region", { name: "Empty lots" })).toBeVisible();
    await expect(plotCard(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Close empty lots" }).click();
    await expect(plotCard(page)).toBeVisible();
  });

  test("AC4: the station answer says where it came from", async ({ page }) => {
    await page.goto("/");
    await tryExample(page);
    const station = plotCard(page).getByRole("group", { name: "Rail station within 500 m" });
    await expect(
      station.getByText("Auto-detected from BMA 500 m station map (BTS Chit Lom)"),
    ).toBeVisible();
    await station.getByText("No", { exact: true }).click();
    await expect(station.getByText("Set by you")).toBeVisible();
  });

  test("AC5 / AC6: drawers take 38vw; Sources has one Official copy per document", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await tryExample(page);
    await rail(page).getByRole("list", { name: "The cuts" }).getByRole("button").first().click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    const width = await drawer.evaluate((d) => d.getBoundingClientRect().width);
    expect(Math.round(width)).toBe(Math.round(1440 * 0.38));
    // The English translation (right after the Thai quote) is body text, not a caption.
    const english = drawer.locator("blockquote + p").first();
    expect(await english.evaluate((p) => getComputedStyle(p).fontSize)).toBe("16px");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Sources", exact: true }).click();
    const sources = page.getByRole("dialog", { name: "Sources" });
    const docs = sources.getByRole("heading", { level: 3 });
    const official = sources.getByRole("link", { name: /Official copy/ });
    await expect(official).toHaveCount(await docs.count());
    await expect(official.first()).toHaveAttribute("href", /#page=1$/);
  });

  test("AC7: Compare reads at row size with room to breathe", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await tryExample(page);
    await page.getByRole("button", { name: /Compare/ }).click();
    const cell = page.getByRole("table").getByRole("cell").first();
    const style = await cell.evaluate((td) => {
      const s = getComputedStyle(td);
      return { size: parseFloat(s.fontSize), pad: [s.paddingTop, s.paddingLeft] };
    });
    expect(style.size).toBeGreaterThanOrEqual(15);
    expect(style.pad).toEqual(["10px", "14px"]);
  });

  // Stage 9 review: the pressed button goes with its card, and the new card mounts already in its
  // new state; keyboard focus must land on the card now shown, never on the page (D1, PK-57).
  test("keyboard focus follows the swap between the No plot yet card and the Plot card", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await emptyCardSettled(page);

    await emptyCard(page).getByRole("button", { name: "Draw a plot" }).focus();
    await page.keyboard.press("Enter");
    await expect(plotCard(page).getByText(/^Click the map at each corner/)).toBeFocused();
    await plotCard(page).getByRole("button", { name: "Cancel" }).focus();
    await page.keyboard.press("Enter");
    await expect(emptyCard(page).getByRole("button", { name: "Draw a plot" })).toBeFocused();

    await emptyCard(page).getByRole("button", { name: "Try the Ratchadamri example" }).focus();
    await page.keyboard.press("Enter");
    await expect(plotCard(page).locator("[data-focus-home]")).toBeFocused();

    // Clear plot (keyboard: at once) brings the empty card back, with focus on Draw.
    await plotCard(page).getByRole("button", { name: "Clear plot" }).focus();
    await page.keyboard.press("Enter");
    await expect(emptyCard(page).getByRole("button", { name: "Draw a plot" })).toBeFocused();
  });

  test("phones: the Plot card sits in the rail, not on the 52svh stage", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await tryExample(page);
    await expect(rail(page).getByRole("region", { name: "Plot", exact: true })).toBeVisible();
    await expect(stage(page).getByRole("region", { name: "Plot", exact: true })).toHaveCount(0);
  });

  test("AC5: drawers fill a phone, and stop at 720 px on a wide screen", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await tryExample(page);
    const width = (name?: string) =>
      page
        .getByRole("dialog", name === undefined ? {} : { name })
        .evaluate((d) => Math.round(d.getBoundingClientRect().width));
    await rail(page).getByRole("list", { name: "The cuts" }).getByRole("button").first().click();
    expect(await width()).toBe(375);
    await page.keyboard.press("Escape");
    // Phones keep Sources in the rail (the top bar has no room for it).
    await rail(page).getByRole("button", { name: "Read the Thai sources" }).click();
    expect(await width("Sources")).toBe(375);
    await page.keyboard.press("Escape");

    await page.setViewportSize({ width: 2200, height: 1000 });
    await page.getByRole("button", { name: "Sources", exact: true }).click();
    expect(await width("Sources")).toBe(720);
  });

  test("tablet: Start over with The cuts sheet open leaves no scrim over the empty card", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto("/");
    await tryExample(page);
    const toggle = page.getByRole("banner").getByRole("button", { name: "The cuts" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await page.getByRole("button", { name: "Start over" }).click();
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(emptyCard(page)).toBeVisible();
    await expect(page.locator("[data-rail-scrim]")).toHaveCount(0);
    await emptyCardSettled(page);
    // The card is clickable, not covered.
    await emptyCard(page).getByRole("button", { name: "Draw a plot" }).click();
    await expect(plotCard(page).getByRole("group", { name: "Drawing" })).toBeVisible();
  });

  // Stage 8: the zoomed-out zone label ran under the Plot card while corners were placed.
  for (const [w, h] of [
    [1440, 900],
    [1280, 800],
    [820, 1180],
  ] as const) {
    test(`the zone label stays clear of the Plot card while drawing at ${String(w)}×${String(h)}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/");
      await emptyCardSettled(page);
      await emptyCard(page).getByRole("button", { name: "Draw a plot" }).click();
      const label = stage(page).getByText("พ.5 Commercial", { exact: true });
      await expect(label).toBeVisible();
      const l = await label.locator("..").boundingBox();
      const c = await plotCard(page).boundingBox();
      if (!l || !c) throw new Error("no boxes");
      const apart = l.x >= c.x + c.width || l.y >= c.y + c.height;
      expect(apart).toBe(true);
    });
  }

  for (const [w, h] of [
    [1440, 900],
    [1280, 800],
    [820, 1180],
    [375, 812],
  ] as const) {
    test(`AC8: no sideways scroll at ${String(w)}×${String(h)}, blank and with the example`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/");
      await expect(emptyCard(page)).toBeVisible();
      await noSideScroll(page);
      await tryExample(page);
      await expect(stage(page).getByText("72 m at the street-side line")).toBeVisible();
      await noSideScroll(page);
    });
  }
});
