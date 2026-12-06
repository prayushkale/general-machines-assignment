import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";

// Story 3 (PK-39): quickstart V1 (three designs + figures), AC7 (select a design → 3D) and AC6
// (a failing card stays visible, with its reason, on the small preset).

const dock = (page: Page) => page.getByRole("region", { name: "Designs" });
const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });

test.describe("three concept designs", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
    await page.goto("/");
  });

  test("V1: the Ratchadamri preset shows three designs with their figures", async ({ page }) => {
    const cards = dock(page).getByRole("button", { name: /^(A|B|C) / });
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText("Slab");
    await expect(cards.nth(1)).toContainText("Podium + tower");
    await expect(cards.nth(2)).toContainText("Stepped terraces");
    for (let i = 0; i < 3; i++) {
      await expect(cards.nth(i)).toContainText(/[\d,]+ m² · FAR \d+\.\d\d/);
      await expect(cards.nth(i)).toContainText(/\d+ floors · \d+ m/);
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
    await expect(view).toHaveAttribute("data-design", "podium-tower");

    const slab = dock(page).getByRole("button", { name: /^A / });
    await slab.click();
    await expect(slab).toHaveAttribute("aria-pressed", "true");
    await expect(view).toHaveAttribute("data-design", "slab");
    const floors = await view.getAttribute("data-design-floors");
    const label = stage(page).locator('[data-callout="design"]');
    await expect(label).toBeVisible();
    await expect(label).toHaveText(new RegExp(`^${floors ?? "?"} floors · \\d+ m$`));
  });

  test("AC6: on the small preset a failing design stays listed with its reason", async ({
    page,
  }) => {
    await page.getByLabel("Preset").selectOption("narrow-soi");
    await page.getByRole("radio", { name: "Mixed use" }).check();
    const slab = dock(page).getByRole("button", { name: /^A / });
    await expect(slab).toContainText("✕ Fails");
    await expect(slab).toContainText("No room is left for offices above the podium and parking.");
    await expect(dock(page).getByRole("button", { name: /^(A|B|C) / })).toHaveCount(3);
  });
});
