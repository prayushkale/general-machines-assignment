import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { emptyCard, tryExample } from "./example.ts";

// Story 9 (PK-45), T084 & T085: accessibility (WCAG AA contrast, keyboard paths, drawer focus
// trap + Esc + focus return, polite live region) and DESIGN §6 responsive breakpoints.

const plotCard = (page: Page) => page.getByRole("region", { name: "Plot", exact: true });
const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const result = (page: Page) => page.getByRole("status", { name: "Result" });
const dock = (page: Page) => page.getByRole("region", { name: "Designs" });

async function expectNoAxeViolations(page: Page, context: string) {
  // Wait for entrance fade animations (drawers, compare table) to reach resting opacity before
  // axe measures WCAG AA contrast; skip infinite decorative loops.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => {
          const timing = a.effect?.getComputedTiming();
          return timing && timing.iterations !== Infinity;
        })
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // MapLibre's internal attribution toggle / canvas controls are third-party DOM.
    .exclude(".maplibregl-ctrl-attrib")
    .analyze();
  expect(
    results.violations,
    `axe violations in ${context}:\n${results.violations
      .map(
        (v) =>
          `- [${v.impact ?? "?"}] ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`,
      )
      .join("\n")}`,
  ).toEqual([]);
}

test.describe("T084: Accessibility (WCAG AA, keyboard paths, drawers, live region)", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
  });

  test("WCAG AA axe scan passes on empty stage, Ratchadamri results, Compare, stale state, and every drawer", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
    await expectNoAxeViolations(page, "desktop empty");

    await tryExample(page);
    await expect(result(page)).toContainText("64,000 m²");
    await expect(stage(page).locator("[data-build]")).toHaveAttribute("data-build", "ready");
    await expectNoAxeViolations(page, "desktop example");

    // Compare table open
    await dock(page)
      .getByRole("button", { name: /Compare/ })
      .click();
    await expect(dock(page).locator("#compare-table")).toBeVisible();
    await expectNoAxeViolations(page, "compare table");
    await dock(page)
      .getByRole("button", { name: /Compare/ })
      .click();

    // Rule drawer
    await page.getByRole("list", { name: "The cuts" }).getByRole("button").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectNoAxeViolations(page, "rule drawer");
    await page.keyboard.press("Escape");

    // Checklist drawer
    await dock(page)
      .getByRole("button", { name: /^Checklist for B / })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectNoAxeViolations(page, "checklist drawer");
    await page.keyboard.press("Escape");

    // Assumptions drawer
    await page.getByText(/^Assumptions \(/).click();
    await page.getByRole("button", { name: "Edit assumptions" }).click();
    await expect(page.getByRole("dialog", { name: "Edit assumptions" })).toBeVisible();
    await expectNoAxeViolations(page, "assumptions drawer");
    await page.keyboard.press("Escape");

    // Sources drawer
    await page
      .getByRole("banner")
      .getByRole("button", { name: /Sources/ })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectNoAxeViolations(page, "sources drawer");
    await page.keyboard.press("Escape");

    // Out-of-date error state (PK-49 contrast check)
    await plotCard(page).getByRole("spinbutton", { name: "Road width (m)" }).fill("");
    await expect(page.getByText("Out of date: fix the plot to update")).toBeVisible();
    await expectNoAxeViolations(page, "stale error state");
  });

  test("WCAG AA axe scan passes on mobile 390 px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
    await expectNoAxeViolations(page, "mobile 390 empty");

    await tryExample(page);
    await expect(result(page)).toContainText("64,000 m²");
    await expect(stage(page).locator("[data-build]")).toHaveAttribute("data-build", "ready");
    await expectNoAxeViolations(page, "mobile 390 example");
  });

  test("drawers trap focus, close on Esc, and return focus to their opener", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await tryExample(page);
    await expect(result(page)).toContainText("64,000 m²");

    const checkDrawerTrap = async (opener: import("@playwright/test").Locator) => {
      await opener.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      // Tab repeatedly: focus must stay inside the dialog on every step.
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Tab");
        const inside = await dialog.evaluate((el) => el.contains(document.activeElement));
        expect(inside, `Tab step ${String(i)} stayed inside drawer`).toBe(true);
      }
      await page.keyboard.press("Shift+Tab");
      const insideBack = await dialog.evaluate((el) => el.contains(document.activeElement));
      expect(insideBack).toBe(true);
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(opener).toBeFocused();
    };

    await checkDrawerTrap(page.getByRole("list", { name: "The cuts" }).getByRole("button").first());
    await checkDrawerTrap(dock(page).getByRole("button", { name: /^Checklist for B / }));
    await page.getByText(/^Assumptions \(/).click();
    await checkDrawerTrap(page.getByRole("button", { name: "Edit assumptions" }));
    await checkDrawerTrap(page.getByRole("banner").getByRole("button", { name: /Sources/ }));
  });

  test("keyboard-only corner placement, road-edge pick, and polite Result live region", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");

    // Start drawing via keyboard (PK-100: from the "No plot yet" card, the only first-load actions)
    const drawBtn = emptyCard(page).getByRole("button", { name: "Draw a plot" });
    await drawBtn.focus();
    await page.keyboard.press("Enter");
    // Focus stays in the new Drawing card rather than dropping to the page (Stage 9 review).
    await expect(plotCard(page).getByText(/^Click the map at each corner/)).toBeFocused();

    const canvas = stage(page).locator(".maplibregl-canvas");
    await expect(canvas).toHaveAttribute("aria-label", /Enter/i);
    await canvas.focus();

    // Place 3 corners using arrow keys to pan the map and Enter to drop each corner.
    const stageState = stage(page).locator("[data-status]");
    const pan = async (keyName: "ArrowRight" | "ArrowDown") => {
      const before = await stageState.getAttribute("data-camera-moves");
      await page.keyboard.press(keyName);
      await expect(stageState).not.toHaveAttribute("data-camera-moves", before ?? "");
      await expect(stageState).toHaveAttribute("data-camera-idle", "true");
    };
    await page.keyboard.press("Enter");
    await expect(plotCard(page)).toContainText(/\b1 corner(?!s)/);
    await pan("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(plotCard(page)).toContainText("2 corners");
    await pan("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(plotCard(page)).toContainText("3 corners");

    // Confirm via keyboard (3 corners complete the parallelogram).
    const confirm = plotCard(page).getByRole("button", { name: "Confirm plot" });
    await expect(confirm).toBeEnabled();
    await confirm.focus();
    await page.keyboard.press("Enter");

    await expect(plotCard(page).getByText("Reading zone…")).toBeHidden();
    await expect(plotCard(page).getByText("Reading the road…")).toBeHidden();

    // Pick another road edge via keyboard
    const edgeOutput = plotCard(page).getByRole("group", { name: "Road edge" }).locator("output");
    const beforeEdge = await edgeOutput.innerText();
    const nextEdge = plotCard(page).getByRole("button", { name: "Next edge" });
    await nextEdge.focus();
    await page.keyboard.press("Enter");
    await expect(edgeOutput).not.toHaveText(beforeEdge);

    // Set road width via keyboard and check the polite live region on Result
    const roadInput = plotCard(page).getByRole("spinbutton", { name: "Road width (m)" });
    await roadInput.focus();
    await roadInput.fill("30");
    await page.keyboard.press("Enter");
    await expect(result(page)).toHaveAttribute("aria-live", "polite");
    await expect(result(page)).toHaveAttribute("aria-atomic", "true");
    await expect(result(page)).toContainText("m²");
  });
});

test.describe("T085: Responsive breakpoints (DESIGN §6)", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
  });

  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [375, 812],
  ] as const) {
    test(`${String(width)}×${String(height)}: zero horizontal overflow empty and with example`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
      const emptyOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(emptyOverflow, `overflow at ${String(width)}px (empty)`).toBe(false);

      await tryExample(page);
      await expect(dock(page).getByRole("button", { name: /^B / })).toBeVisible();
      const loadedOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(loadedOverflow, `overflow at ${String(width)}px (loaded)`).toBe(false);
      // On tablet (768–1023 px), also open the rail sheet and verify no horizontal overflow.
      if (width >= 768 && width < 1024) {
        await page.getByRole("button", { name: "The cuts", exact: true }).click();
        await expect(result(page)).toContainText("64,000 m²");
        const sheetOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(sheetOverflow, `overflow at ${String(width)}px (sheet open)`).toBe(false);
      }
    });
  }

  test("1024 px: rail is 340 px, dock cards shrink to name + verdict, drawer is 500 px (PK-100)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/");
    await tryExample(page);
    await expect(result(page)).toContainText("64,000 m²");

    const railBox = await page.getByRole("complementary", { name: "The cuts" }).boundingBox();
    expect(railBox?.width).toBeCloseTo(340, 0);

    // Compact dock card: SVG glyph is hidden, title and verdict stay visible.
    await expect(dock(page).locator("svg").first()).toBeHidden();
    await expect(dock(page).getByRole("button", { name: /^A / })).toBeVisible();

    // PK-100 AC5: drawers are clamp(500px, 38vw, 720px): 500 px at 1024.
    await page.getByRole("list", { name: "The cuts" }).getByRole("button").first().click();
    const drawerBox = await page.getByRole("dialog").boundingBox();
    expect(Math.round(drawerBox?.width ?? 0)).toBe(500);
  });

  test("768 px: rail becomes collapsible 'The cuts' left sheet; dock stays visible", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/");
    await tryExample(page);
    await expect(dock(page).getByRole("button", { name: /^B / })).toBeVisible();

    const toggle = page.getByRole("button", { name: "The cuts", exact: true });
    const rail = page.locator("#rail-sheet");
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(rail).toHaveAttribute("data-sheet-open", "false");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(rail).toHaveAttribute("data-sheet-open", "true");
    await expect(result(page)).toContainText("64,000 m²");

    // Opening AssumptionsDrawer from the tablet rail sheet must render full-viewport on the right
    // (not clipped inside the 360 px rail sheet), and Esc must close only the drawer.
    await rail.getByText(/^Assumptions \(/).click();
    const editBtn = rail.getByRole("button", { name: "Edit assumptions" });
    await editBtn.click();
    const dialog = page.getByRole("dialog", { name: "Edit assumptions" });
    await expect(dialog).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    expect(dialogBox?.x ?? 0).toBeGreaterThan(250);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(rail).toHaveAttribute("data-sheet-open", "true");
    await expect(editBtn).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(rail).toHaveAttribute("data-sheet-open", "false");
    await expect(toggle).toBeFocused();
  });

  test("390 px: single column, mobile laptop note visible, vertical design dock", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await tryExample(page);
    await expect(
      plotCard(page).getByText("Best on a laptop: drawing a plot needs a mouse"),
    ).toBeVisible();
    const a = await dock(page).getByRole("button", { name: /^A / }).boundingBox();
    const b = await dock(page).getByRole("button", { name: /^B / }).boundingBox();
    if (!a || !b) throw new Error("missing dock cards");
    // Vertical stack: card B sits below card A, not beside it.
    expect(b.y).toBeGreaterThanOrEqual(a.y + a.height);
  });
});
