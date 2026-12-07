import { expect, test } from "@playwright/test";
import { tryExample } from "./example.ts";

// Story 1 (PK-37): quickstart V1 (limits part) and V4 (FAR rule drawer), plus the 12 m road cap.

test.describe("cited rules for the benchmark plot", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await tryExample(page);
  });

  test("V1: the Ratchadamri preset shows every limit on first load", async ({ page }) => {
    const plot = page.getByRole("region", { name: "Plot" });
    await expect(plot).toContainText("6,400 m²");
    await expect(plot).toContainText("4 rai 0 ngan 0 wah");

    const cuts = page.getByRole("list", { name: "The cuts" });
    await expect(cuts.getByRole("button", { name: /Floor-area cap/ })).toContainText("64,000 m²");
    await expect(cuts.getByRole("button", { name: /Open space/ })).toContainText("1,920 m²");
    await expect(cuts.getByRole("button", { name: /Permeable green/ })).toContainText("960 m²");
    await expect(cuts.getByRole("button", { name: /Setback/ })).toContainText("6 m");
    await expect(cuts.getByRole("button", { name: /Height plane/ })).toContainText("72 m");
    await expect(cuts.getByRole("button", { name: /FAR bonus/ })).toContainText("To settle");
    // PK-86: 64,000 m² is over 30,000 m², so MR 33 ข้อ 2 para 2 (road ≥ 18 m) applies.
    const road = cuts.getByRole("button", { name: /Road and frontage/ });
    await expect(road).toContainText("Road ≥ 18 m, frontage ≥ 12 m");
    await expect(road).toContainText("MR 33 ข้อ 2 para 2");
    // FR-052: the collapsed bar is always on screen; opening it shows the full list.
    const bar = page.getByText(/^Assumptions \(\d+\)$/);
    await expect(bar).toBeInViewport();
    await bar.click();
    await expect(page.getByRole("list", { name: "Assumptions" })).toContainText(
      "strictest rule wins",
    );
  });

  test("V2 (rules part): a 12 m road caps floor area at 30,000 m² under MR 33 ข้อ 2", async ({
    page,
  }) => {
    // 18 sequential stepper clicks + re-renders can exceed 30 s under full-suite parallel load.
    test.setTimeout(60_000);
    const narrower = page.getByRole("button", { name: "Narrower road" });
    for (let i = 0; i < 18; i++) await narrower.click();
    await expect(page.getByRole("spinbutton", { name: "Road width (m)" })).toHaveValue("12");
    const cap = page
      .getByRole("list", { name: "The cuts" })
      .getByRole("button", { name: /Floor-area cap/ });
    await expect(cap).toContainText("30,000 m²");
    await expect(cap).toContainText("Governs");
    await expect(cap).toContainText("MR 33 ข้อ 2");
    // PK-86: at 30,000 m² the 10 m rule of ข้อ 2 para 1 applies.
    const road = page
      .getByRole("list", { name: "The cuts" })
      .getByRole("button", { name: /Road and frontage/ });
    await expect(road).toContainText("Road ≥ 10 m, frontage ≥ 12 m");
    await expect(road).toContainText("MR 33 ข้อ 2 para 1");
  });

  test("the Assumptions bar owns the rail's bottom edge, the Result line sits on it", async ({
    page,
  }) => {
    // A laptop-height screen, measured at first paint with no scrolling: the headline result
    // must already sit on the Assumptions bar (Stage 8 defect D3: it used to sit below the fold).
    await page.setViewportSize({ width: 1440, height: 900 });
    // A first visit: beforeEach already saved a session, which would restore the example (PK-58).
    await page.addInitScript(() => {
      localStorage.clear();
    });
    await page.goto("/");
    await tryExample(page);
    const rail = page.getByRole("complementary", { name: "Plot and rules" });
    await expect(page.getByRole("status", { name: "Result" })).toBeInViewport();
    const railBox = await rail.boundingBox();
    // The sticky Result block: the figures plus the "Show what the law removes" toggle below them.
    const resultBox = await page
      .getByRole("status", { name: "Result" })
      .locator("..")
      .boundingBox();
    const barBox = await page.getByText(/^Assumptions \(\d+\)$/).boundingBox();
    if (!railBox || !resultBox || !barBox) throw new Error("rail, Result or Assumptions missing");
    // The bar's box is the summary; its details wrapper adds only the 1 px top border.
    expect(Math.abs(railBox.y + railBox.height - (barBox.y + barBox.height))).toBeLessThanOrEqual(
      1,
    );
    expect(Math.abs(resultBox.y + resultBox.height - barBox.y)).toBeLessThanOrEqual(2);
  });

  test("V4: the FAR row opens the clause, Thai sentence and archived page", async ({ page }) => {
    const row = page
      .getByRole("list", { name: "The cuts" })
      .getByRole("button", { name: /Floor-area cap/ });
    await row.click();
    const drawer = page.getByRole("dialog", { name: "Floor-area cap" });
    await expect(drawer).toContainText("What this means");
    await expect(drawer).toContainText("Plan 2556 ข้อ 22 para 3(1)");
    await expect(drawer.locator('[lang="th"]').first()).toContainText("10 : 1");

    const link = drawer.getByRole("link", { name: "Open source document, page 50 ↗" });
    await expect(link).toHaveAttribute(
      "href",
      "/sources/bkk-comprehensive-plan-2556-gazette.pdf#page=50",
    );
    const pdf = await page.request.get("/sources/bkk-comprehensive-plan-2556-gazette.pdf");
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toContain("pdf");

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(row).toBeFocused();
  });
});
