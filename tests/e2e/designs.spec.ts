import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { EXAMPLE_RESULT_MS, emptyCard, emptyCardSettled, tryExample } from "./example.ts";

// Story 3 (PK-39): quickstart V1 (three designs + figures), AC7 (select a design → 3D) and AC6
// (a failing card stays visible, with its reason, on the small preset).

const dock = (page: Page) => page.getByRole("region", { name: "Designs" });
const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });

test.describe("three concept designs", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
    await page.goto("/");
    await tryExample(page);
  });

  test("V1: the Ratchadamri preset shows three designs with their figures", async ({ page }) => {
    const cards = dock(page).getByRole("button", { name: /^(A|B|C) / });
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText("Slab");
    await expect(cards.nth(1)).toContainText("Podium + tower");
    await expect(cards.nth(2)).toContainText("Stepped terraces");
    for (let i = 0; i < 3; i++) {
      await expect(cards.nth(i)).toContainText(/[\d,]+ m² · FAR \d+\.\d\d/);
      await expect(cards.nth(i)).toContainText(/\d+ floors · [\d.]+ m/);
      await expect(cards.nth(i).locator("svg polygon").first()).toBeAttached();
    }

    await dock(page)
      .getByRole("button", { name: /Compare/ })
      .click();
    const table = dock(page).getByRole("table");
    for (const row of [
      "Total floor area",
      "FAR used",
      "Floors",
      "Height",
      "Units or rooms",
      "Parking required / provided",
      "Parking levels",
      "Open space",
    ]) {
      await expect(table.getByRole("rowheader", { name: row })).toBeVisible();
    }
    await expect(table).toContainText("rooms");
  });

  test("AC7: selecting a design card draws that design in 3D, labelled", async ({ page }) => {
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
    const view = stage(page).locator("[data-design]");
    // PK-101: the example opens on the design with the most floor area (Stepped, by use area).
    await expect(view).toHaveAttribute("data-design", "stepped");

    const slab = dock(page).getByRole("button", { name: /^A / });
    await slab.click();
    await expect(slab).toHaveAttribute("aria-pressed", "true");
    await expect(view).toHaveAttribute("data-design", "slab");
    const floors = await view.getAttribute("data-design-floors");
    const label = stage(page).locator('[data-callout="design"]');
    await expect(label).toBeVisible();
    await expect(label).toHaveText(new RegExp(`^${floors ?? "?"} floors · [\\d.]+ m$`));
  });

  // Stage 8 defect D5: below 768 px the stacked dock sat over the 52svh stage, hiding the
  // massing and the Plan|3D control. DESIGN §6: stage, then the dock as a vertical list.
  test("375 px: the dock is a list below the 3D view, not over it", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    // A first visit: beforeEach already saved a session, which would restore the example (PK-58).
    await page.addInitScript(() => {
      localStorage.clear();
    });
    await page.goto("/");
    await tryExample(page);
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
    const view = await stage(page).locator("[data-status]").boundingBox();
    const list = await dock(page).boundingBox();
    if (!view || !list) throw new Error("view or dock has no box");
    expect(list.y).toBeGreaterThanOrEqual(view.y + view.height - 1);
    await expect(stage(page).getByRole("group", { name: "View" })).toBeInViewport();
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);
  });

  // PK-76: below 768 px the rail sits under the stage. Loading the example grows the design list
  // between them by ~460 px; the browser's scroll anchoring then followed the rail down
  // (scrollY 279 → 741), taking the 3D view and Plan|3D off screen.
  test("375 px: loading the example keeps a scrolled page where it was", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => {
      localStorage.clear();
    });
    await page.goto("/");
    await emptyCardSettled(page);
    const scrollY = () => page.evaluate(() => window.scrollY);
    await page.evaluate(() => {
      window.scrollTo(0, 200);
    });
    await expect.poll(scrollY).toBe(200);
    await emptyCard(page).getByRole("button", { name: "Try the Ratchadamri example" }).click();
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
    await expect(dock(page).getByRole("button", { name: /^(A|B|C) / })).toHaveCount(3);
    expect(await scrollY()).toBe(200);
  });

  // PK-76 review: the same load from the rail's own button, with the page scrolled down to it.
  // There the user is reading the rail, so it keeps its place and the design list grows above
  // the screen, rather than the rail (and the button just tapped) dropping 460 px.
  test("375 px: loading the example from the rail keeps the rail still", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => {
      localStorage.clear();
    });
    await page.goto("/");
    await emptyCardSettled(page);
    const plotCard = page.getByRole("region", { name: "Plot", exact: true });
    const button = plotCard.getByRole("button", { name: "Try the Ratchadamri example" });
    await button.scrollIntoViewIfNeeded();
    await expect(stage(page)).not.toBeInViewport();
    const before = await plotCard.boundingBox();
    await button.click();
    await expect(dock(page).getByRole("button", { name: /^(A|B|C) / })).toHaveCount(3, {
      timeout: EXAMPLE_RESULT_MS,
    });
    const after = await plotCard.boundingBox();
    if (!before || !after) throw new Error("the Plot card has no box");
    // The design list adds ~460 px above the rail (the bug measured 443). ~19 px is the card's
    // own reflow ("Try the example" becomes "Clear plot"), the same as before PK-76.
    expect(Math.abs(after.y - before.y)).toBeLessThan(60);
  });

  // PK-82: the top bar (Sources, Mute, Start over) once made the page 399 px wide at 375 px.
  // Its other states must fit too: muted (the first-visit default, PK-91), unmuted, and with
  // "Start over" asking its question.
  test("375 px: the top bar fits muted, unmuted and when Start over asks", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const scrollWidth = () => page.evaluate(() => document.documentElement.scrollWidth);
    const mute = page.getByRole("button", { name: "Mute narration" });
    await expect(mute).toHaveAttribute("aria-pressed", "true");
    await expect.poll(scrollWidth).toBeLessThanOrEqual(375);
    await mute.click();
    await expect(mute).toHaveAttribute("aria-pressed", "false");
    expect(await scrollWidth()).toBeLessThanOrEqual(375);
    await page.getByRole("button", { name: "Start over" }).click();
    await expect(page.getByRole("group", { name: "Start over?" })).toBeAttached();
    expect(await scrollWidth()).toBeLessThanOrEqual(375);
  });

  test("PK-85: the example says a rail station is within 500 m, so a 10 m road keeps the hotel", async ({
    page,
  }) => {
    // The hotel's 80-room test: on the hotel itself, not whichever type Recommend one picks.
    await page
      .getByRole("group", { name: "Building type" })
      .getByRole("radio", { name: "Hotel with retail below" })
      .check();
    const station = page.getByRole("group", { name: "Rail station within 500 m" });
    await expect(station.getByRole("radio", { name: "Yes" })).toBeChecked();
    await expect(station.getByRole("radio", { name: "No" })).not.toBeChecked();
    const width = page.getByRole("spinbutton", { name: "Road width (m)" });
    await width.fill("10");
    await expect(width).toHaveValue("10");
    // BTS Chit Lom exempts the 80-room test (Plan 2556 ข้อ 22 para 2); MR 33 still caps the road.
    await expect(dock(page).getByRole("button", { name: /^(A|B|C) / })).toHaveCount(3);
    await expect(dock(page)).not.toContainText("over 80 hotel rooms");
    // Answering No brings the cap back: the station answer is what lifted it.
    await station.getByRole("radio", { name: "No" }).check();
    await expect(dock(page)).toContainText("over 80 hotel rooms needs a 12 m road");
  });

  test("PK-101: the example opens on Recommend one and its best design; a clicked card stays", async ({
    page,
  }) => {
    const types = page.getByRole("group", { name: "Building type" });
    await expect(types.getByRole("radio", { name: "Recommend one" })).toBeChecked();
    // All three reach 64,000 m² at 30 m; Stepped leaves the most for uses after parking.
    const stepped = dock(page).getByRole("button", { name: /^C / });
    await expect(stepped).toHaveAttribute("aria-pressed", "true");
    const view = stage(page).locator("[data-design]");
    await expect(view).toHaveAttribute("data-design", "stepped");

    // Until a card is clicked, a what-if follows the winner: at 12 m the Slab allows the most.
    const width = page.getByRole("spinbutton", { name: "Road width (m)" });
    await width.fill("12");
    await expect(view).toHaveAttribute("data-design", "slab");

    // A clicked card stays through later what-ifs on the same plot.
    const podium = dock(page).getByRole("button", { name: /^B / });
    await podium.click();
    await expect(view).toHaveAttribute("data-design", "podium-tower");
    await width.fill("30");
    await expect(width).toHaveValue("30");
    await expect(view).toHaveAttribute("data-design", /.+/);
    await expect(podium).toHaveAttribute("aria-pressed", "true");
    await expect(view).toHaveAttribute("data-design", "podium-tower");
  });

  test("AC6: a failing design stays listed with its reason (the example on an 8 m road)", async ({
    page,
  }) => {
    const width = page.getByRole("spinbutton", { name: "Road width (m)" });
    await width.fill("8");
    await expect(width).toHaveValue("8");
    const podium = dock(page).getByRole("button", { name: /^B / });
    await expect(podium).toContainText("✕ Fails");
    await expect(podium).toContainText(
      "No room is left for hotel rooms above the podium and parking.",
    );
    await expect(dock(page).getByRole("button", { name: /^(A|B|C) / })).toHaveCount(3);
    // Selected, it is drawn faded with its reason on the stage, never as a valid building (I6).
    await podium.click();
    await expect(page.getByRole("status").filter({ hasText: "This design fails." })).toContainText(
      /No room is left for hotel rooms/,
    );
    await expect(page.locator('[data-callout="design"]')).toHaveText(/ · fails$/);
  });
});
