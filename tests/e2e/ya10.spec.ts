import { expect, test } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// Story 11 (PK-47, US6-1, FR-019): second zone ย.10 (Bangkok Plan ข้อ 17: FAR 8:1, OSR 4 %).

test.describe("second zone ย.10 (PK-47)", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
    await page.goto("/");
    await tryExample(page);
  });

  test("AC1: Ratchadamri set to ย.10 as a condo shows FAR 8:1 (51,200 m²) and OSR 4 % (≥ 2,048 m²) with clauses cited", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    const plot = page.getByRole("region", { name: "Plot" });
    await plot.getByRole("combobox", { name: "Zone rules" }).selectOption("ย.10");
    await plot.getByRole("radio", { name: "Residential condominium" }).check();

    await expect(plot).toContainText("ย.10 Residential");
    await expect(plot).toContainText("This plot is in พ.5; showing ย.10 rules as a what-if.");

    const cuts = page.getByRole("list", { name: "The cuts" });
    const floor = cuts.getByRole("button", { name: /Floor-area cap/ });
    await expect(floor).toContainText("51,200 m²");
    await expect(floor).toContainText("FAR 8:1");
    await expect(floor).toContainText("Plan 2556 ข้อ 17 para 3(1)");

    const open = cuts.getByRole("button", { name: /Open space/ });
    await expect(open).toContainText("2,048 m²");
    await expect(open).toContainText("OSR 4 %");
    await expect(open).toContainText("Plan 2556 ข้อ 17 para 3(2)");

    const perm = cuts.getByRole("button", { name: /Permeable green/ });
    await expect(perm).toContainText("1,024 m²");
    await expect(perm).toContainText("Plan 2556 ข้อ 17 para 3(2)");

    await expect(page.getByRole("status", { name: "Result" })).toContainText("51,200 m²");

    // Rule drawer shows verbatim ข้อ 17 para 3(1), page 37 link, and the boxed gazette crop.
    await floor.click();
    const drawer = page.getByRole("dialog", { name: "Floor-area cap" });
    await expect(drawer).toContainText("Plan 2556 ข้อ 17 para 3(1)");
    await expect(drawer.locator('[lang="th"]').first()).toContainText("8 : 1");
    await expect(
      drawer.getByRole("link", { name: "Open source document, page 37 ↗" }),
    ).toHaveAttribute("href", "/sources/bkk-comprehensive-plan-2556-gazette.pdf#page=37");
    const crop = drawer.locator('img[src="/evidence/ya10Far.webp"]');
    await expect(crop).toBeVisible();
    await expect
      .poll(() => crop.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    expect(errors).toEqual([]);
  });
});
