import { expect, test, type Locator } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-49: when the plot input goes invalid, the Cut List keeps the last valid result under the
// "Out of date" stripe (DESIGN §8) at full strength, so its text keeps WCAG AA contrast.

/** The opacity the user actually sees: the product of the element's and every ancestor's. */
async function effectiveOpacity(el: Locator): Promise<number> {
  return el.evaluate((node) => {
    let o = 1;
    for (let n: Element | null = node; n; n = n.parentElement) {
      o *= Number(getComputedStyle(n).opacity);
    }
    return o;
  });
}

test.describe("out-of-date Cut List", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
  });

  test("PK-49: keeps the stripe and the last result at full opacity", async ({ page }) => {
    await page.goto("/");
    await tryExample(page);
    const result = page.getByRole("status", { name: "Result" });
    await expect(result).toBeVisible();

    // Clearing the road width makes the input invalid; the last valid result stays on screen.
    await page
      .getByRole("region", { name: "Plot" })
      .getByRole("spinbutton", { name: "Road width (m)" })
      .fill("");
    const stripe = page
      .getByRole("alert")
      .filter({ hasText: "Out of date: fix the plot to update" });
    await expect(stripe).toBeVisible();

    const cuts = page.getByRole("list", { name: "The cuts" });
    await expect(cuts).toBeVisible();
    expect(await effectiveOpacity(cuts.getByRole("listitem").first())).toBe(1);
    expect(await effectiveOpacity(result.locator("> *").first())).toBe(1);
    expect(await effectiveOpacity(stripe)).toBe(1);
    expect(
      await effectiveOpacity(page.getByRole("switch", { name: "Show what the law removes" })),
    ).toBe(1);
  });
});
