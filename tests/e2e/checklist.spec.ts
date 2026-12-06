import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";

// Story 4 (PK-40), T054: open each design's checklist. Ratchadamri with a 12 m road stays legal
// (the solver caps floor area at 30,000 m²), so the Fail-with-gap case uses the narrow soi with
// Mixed use on its 8 m road, where the Slab is short of parking (decided 2026-12-06).

const dock = (page: Page) => page.getByRole("region", { name: "Designs" });
const GROUPS = /^(Fail|To settle|Pass|On drawings) \(\d+\)$/;

test.describe("a checklist for every design", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
    await page.goto("/");
  });

  test("Ratchadamri, 12 m road: each checklist opens, groups its rows and totals the floors", async ({
    page,
  }) => {
    const narrower = page.getByRole("button", { name: "Narrower road" });
    for (let i = 0; i < 18; i++) await narrower.click();
    await expect(page.getByRole("spinbutton", { name: "Road width (m)" })).toHaveValue("12");

    for (const name of ["A Slab", "B Podium + tower", "C Stepped terraces"]) {
      const card = dock(page).getByRole("button", { name: new RegExp(`^${name[0] ?? ""} `) });
      await expect(card.getByRole("img", { name: /pass, \d+ fail/ })).toBeVisible();

      const opener = dock(page).getByRole("button", { name: `Checklist for ${name}` });
      await opener.click();
      const drawer = page.getByRole("dialog", { name: `Checklist: ${name}` });
      await expect(drawer).toBeVisible();

      // Groups in order, fails first; fire, accessibility and energy on drawings; EIA a known gap.
      const groups = await drawer.getByRole("heading", { level: 3 }).allTextContents();
      const order = groups.filter((g) => GROUPS.test(g)).map((g) => g.replace(/ \(\d+\)$/, ""));
      expect(order).toEqual(
        ["Fail", "To settle", "Pass", "On drawings"].filter((g) => order.includes(g)),
      );
      expect(order).toContain("On drawings");
      await expect(drawer.getByRole("row", { name: /^Fire safety/ })).toContainText("On drawings");
      await expect(drawer.getByRole("row", { name: /^Environmental impact/ })).toContainText(
        "Known gap",
      );
      await expect(drawer.getByRole("row", { name: /^Road width/ })).toContainText("Pass");

      const total = drawer.getByRole("table", { name: "Floor stack" }).getByRole("row").last();
      await expect(total).toContainText(/Total\s*[\d,]+ m²/);

      await page.keyboard.press("Escape");
      await expect(drawer).toBeHidden();
      await expect(opener).toBeFocused();
    }
  });

  test("narrow soi, Mixed use, 8 m road: a Fail row shows the numeric gap", async ({ page }) => {
    await page.getByLabel("Preset").selectOption("narrow-soi");
    await page.getByRole("radio", { name: "Mixed use" }).check();
    const slab = dock(page).getByRole("button", { name: /^A / });
    await expect(slab).toContainText("✕ Fails");
    // A failing card leads with its fails (DESIGN §7.5).
    await expect(slab.getByRole("img", { name: /^[1-9]\d* fail, \d+ pass/ })).toBeVisible();

    await dock(page).getByRole("button", { name: "Checklist for A Slab" }).click();
    const drawer = page.getByRole("dialog", { name: "Checklist: A Slab" });
    const first = drawer.getByRole("heading", { level: 3 }).first();
    await expect(first).toHaveText(/^Fail \(\d+\)$/);
    await expect(drawer.getByRole("row", { name: /^Parking/ })).toContainText(
      /needs ≥ \d+ spaces, have \d+ spaces/,
    );
  });
});
