import { expect, test } from "@playwright/test";

// Story 0 acceptance criterion 5: the empty app shell (DESIGN.md §6, §8 Stage "Empty").

const DISCLAIMER =
  "Concept feasibility only, not legal or architectural advice. Confirm with the district permit office and a licensed architect.";

test.describe("app shell", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("has the product title", async ({ page }) => {
    await expect(page).toHaveTitle(/Buildable Bangkok/);
    await expect(page.getByRole("banner")).toContainText("Buildable Bangkok");
  });

  test("shows the rail and the stage's empty card", async ({ page }) => {
    await expect(page.getByRole("complementary", { name: "Plot and rules" })).toBeVisible();
    const stage = page.getByRole("region", { name: "Map and 3D view" });
    await expect(stage).toBeVisible();
    await expect(stage).toContainText("Click the corners of your plot. Or start from a preset.");
  });

  test("always shows the FR-053 disclaimer", async ({ page }) => {
    await expect(page.getByRole("contentinfo")).toContainText(DISCLAIMER);
  });

  test("renders without console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.reload();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    expect(errors).toEqual([]);
  });
});
