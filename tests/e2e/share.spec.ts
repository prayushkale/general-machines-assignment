import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// Story 8 (PK-44), T081: quickstart V6 (change 4 inputs, Copy link, open it in a fresh browser
// context: same inputs and outputs) and V7 (a damaged link loads the example with a notice).

const plotCard = (page: Page) => page.getByRole("region", { name: "Plot", exact: true });
const result = (page: Page) => page.getByRole("status", { name: "Result" });
const cuts = (page: Page) => page.getByRole("list", { name: "The cuts" });
const dock = (page: Page) => page.getByRole("region", { name: "Designs" });
const removed = (page: Page) => page.getByRole("switch", { name: "Show what the law removes" });

/** Everything a reader compares: the inputs and every output on the rail and the dock. */
async function outputs(page: Page) {
  const card = plotCard(page);
  return {
    road: await card.getByLabel("Road width (m)").inputValue(),
    condo: await card.getByRole("radio", { name: "Residential condominium" }).isChecked(),
    removed: await removed(page).getAttribute("aria-checked"),
    selected: await dock(page).locator('[aria-pressed="true"]').innerText(),
    result: await result(page).innerText(),
    cuts: await cuts(page).innerText(),
  };
}

test.beforeEach(async ({ page }) => {
  await offlineBasemap(page);
});

test("V6: a copied link opens the same scenario in a fresh browser", async ({
  page,
  browser,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Copy link" })).toBeDisabled();
  await tryExample(page);
  await expect(result(page)).toContainText("64,000 m²");

  // Four inputs: road, building type, the design and the "what the law removes" toggle.
  const card = plotCard(page);
  await card.getByLabel("Road width (m)").fill("12");
  await card.getByLabel("Road width (m)").press("Enter");
  await card.getByRole("radio", { name: "Residential condominium" }).check();
  await dock(page).getByRole("button", { name: /^A / }).click();
  await removed(page).click();
  await expect(removed(page)).toHaveAttribute("aria-checked", "false");
  await expect(result(page)).toContainText("30,000 m²");
  const before = await outputs(page);

  const button = page.getByRole("button", { name: "Copy link" });
  await button.click();
  await expect(button).toHaveText("Copied");
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/\/#s=[A-Za-z0-9_-]+$/);
  expect(page.url()).toBe(link);
  await expect(button).toHaveText("Copy link");

  // A fresh context: no saved session, nothing shared but the link.
  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await offlineBasemap(other);
  await other.goto(link);
  await expect(result(other)).toBeVisible();
  await expect(removed(other)).toHaveAttribute("aria-checked", "false");
  await expect.poll(() => outputs(other)).toEqual(before);
  await expect(other.getByRole("alert")).toHaveCount(0);
  await fresh.close();
});

test("V7: a damaged link loads the Ratchadamri example with a notice", async ({ page }) => {
  await page.goto("/#s=garbage");
  await expect(page.getByRole("alert")).toContainText(
    "This link could not be read. Showing the Ratchadamri example instead.",
  );
  await expect(result(page)).toContainText("64,000 m²");
  // The address bar now holds the example's own link, so a refresh does not repeat the notice.
  await expect.poll(() => page.url()).toMatch(/\/#s=[A-Za-z0-9_-]+$/);
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.reload();
  await expect(result(page)).toContainText("64,000 m²");
  await expect(page.getByRole("alert")).toHaveCount(0);
});
