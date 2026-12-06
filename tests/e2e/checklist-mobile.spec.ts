import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// Story 4 (PK-40), Stage 8 findings: at 375 px the checklist drawer overflowed by the scrollbar's
// width (it was sized in 100vw) and its four columns squeezed the rule text to ~100 px.
// Playwright hides scrollbars by default; keep them, so the page has a classic scrollbar that
// takes up width the way it does in a narrowed desktop browser.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const dock = (page: Page) => page.getByRole("region", { name: "Designs" });

test.describe("a checklist for every design, on a phone-width desktop window", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
    await page.goto("/");
    await tryExample(page);
  });

  test("375 px: the drawer fits beside a scrollbar and each row reads as a card", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await dock(page).getByRole("button", { name: "Checklist for B Podium + tower" }).click();
    const drawer = page.getByRole("dialog", { name: "Checklist: B Podium + tower" });
    await expect(drawer).toBeVisible();
    // Measure the drawer at rest, after its slide-in (PK-54 drawer entrance).
    await drawer.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));

    const box = await drawer.boundingBox();
    const visible = await page.evaluate(() => document.documentElement.clientWidth);
    expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? Infinity)).toBeLessThanOrEqual(visible + 0.5);

    // The rule's name, note and clauses take the card's full width, not a quarter of it.
    const row = drawer.getByRole("row", { name: /^Setback/ });
    const rule = await row.getByRole("rowheader").boundingBox();
    const table = await drawer.getByRole("table", { name: "Pass" }).boundingBox();
    expect(rule?.width ?? 0).toBeGreaterThan((table?.width ?? Infinity) * 0.9);
    // With the column headers out of view, each number carries its own label.
    await expect(row.getByText("Permitted", { exact: true })).toBeVisible();
    await expect(row.getByText("Proposed", { exact: true })).toBeVisible();
  });
});
