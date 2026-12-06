import { expect, test } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// Story 0 acceptance criterion 5: the app shell (DESIGN.md §6). Since Story 2 the stage opens on
// the Ratchadamri preset in 3D; the Empty card returns with drawing (Story 6, CHK010).

const DISCLAIMER =
  "Concept feasibility only, not legal or architectural advice. Confirm with the district permit office and a licensed architect.";

test.describe("app shell", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
    await page.goto("/");
    await tryExample(page);
  });

  test("has the product title", async ({ page }) => {
    await expect(page).toHaveTitle(/Buildable Bangkok/);
    await expect(page.getByRole("banner")).toContainText("Buildable Bangkok");
  });

  test("shows the rail and the stage", async ({ page }) => {
    await expect(page.getByRole("complementary", { name: "Plot and rules" })).toBeVisible();
    const stage = page.getByRole("region", { name: "Map and 3D view" });
    await expect(stage).toBeVisible();
    await expect(stage.locator("[data-status]")).toHaveAttribute("data-status", "ready");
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
