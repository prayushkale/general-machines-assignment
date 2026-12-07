import { expect, test } from "@playwright/test";
import { tryExample } from "./example.ts";

// PK-46 (US5-1, AC1): the FAR rule drawer shows the gazette crop with ข้อ 22 para 3(1) boxed,
// linking to the full page; the crop is only requested once the drawer opens.

test.describe("gazette evidence crops", () => {
  test("AC1: the FAR drawer shows the ข้อ 22 para 3(1) crop, linked to page 50", async ({
    page,
  }) => {
    const crops: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/evidence/")) crops.push(r.url());
    });
    await page.goto("/");
    await tryExample(page);
    expect(crops).toEqual([]);

    await page
      .getByRole("list", { name: "The cuts" })
      .getByRole("button", { name: /Floor-area cap/ })
      .click();
    const drawer = page.getByRole("dialog", { name: "Floor-area cap" });
    const img = drawer.locator('img[src="/evidence/pa5Far.webp"]');
    await img.scrollIntoViewIfNeeded();
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("alt", /มีอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินไม่เกิน 10 : 1/);
    // The image decoded (not a broken icon) at its natural size.
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth))
      .toBeGreaterThan(0);

    const link = drawer.locator('a:has(img[src="/evidence/pa5Far.webp"])');
    await expect(link).toHaveAttribute(
      "href",
      "/sources/bkk-comprehensive-plan-2556-gazette.pdf#page=50",
    );
    await expect(drawer).toContainText("with the cited sentence boxed in red");
  });
});
