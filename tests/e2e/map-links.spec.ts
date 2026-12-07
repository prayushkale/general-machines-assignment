import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";
import { DUMMY_GOOGLE_KEY, stubGoogleEmbed, withoutGoogleKey } from "./googleMaps.ts";

// PK-105: the in-app Google Maps / Street View preview card (Maps Embed API) and its keyless
// fallback. Google's embed host is stubbed (googleMaps.ts), never reached.

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const card = (page: Page) => page.getByRole("region", { name: "Map preview" });
const frame = (page: Page) => card(page).locator("iframe");

test.beforeEach(async ({ page }) => {
  await offlineBasemap(page);
});

async function ready(page: Page): Promise<void> {
  await page.goto("/");
  await tryExample(page);
  await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
}

test("AC1/AC2: open on Street View, switch, expand, pop out, and close with × and Escape", async ({
  page,
}) => {
  const urls = await stubGoogleEmbed(page);
  await ready(page);

  // AC1: closed by default, so the 3D view stays clear.
  await expect(card(page)).toHaveCount(0);
  await stage(page).getByRole("button", { name: "Street View", exact: true }).click();
  await expect(card(page)).toBeVisible();
  await expect(
    card(page).getByRole("button", { name: "Street View", pressed: true }),
  ).toBeVisible();
  await expect(frame(page)).toHaveAttribute(
    "src",
    new RegExp(
      `^https://www\\.google\\.com/maps/embed/v1/streetview\\?key=${DUMMY_GOOGLE_KEY}&location=13\\.74\\d+,100\\.54\\d+&heading=\\d+&pitch=0&fov=90$`,
    ),
  );
  await expect.poll(() => urls.some((u) => u.includes("/embed/v1/streetview?"))).toBe(true);

  // Anchored at the stage's bottom-right, inside it, at the compact size.
  const s = await stage(page).boundingBox();
  const c = await card(page).boundingBox();
  if (!s || !c) throw new Error("no layout");
  expect(c.x + c.width).toBeLessThanOrEqual(s.x + s.width);
  expect(c.y + c.height).toBeLessThanOrEqual(s.y + s.height);
  expect(c.x).toBeGreaterThan(s.x + s.width / 2);
  expect(Math.round(c.width)).toBe(360);
  expect(Math.round(c.height)).toBe(280);

  // AC2: switch to Satellite; the pop-out follows and never carries the key.
  await card(page).getByRole("button", { name: "Satellite" }).click();
  await expect(frame(page)).toHaveAttribute(
    "src",
    /\/maps\/embed\/v1\/view\?key=[^&]+&center=13\.74\d+,100\.54\d+&zoom=19&maptype=satellite$/,
  );
  const popOut = card(page).getByRole("link", { name: /Open in new tab/ });
  await expect(popOut).toHaveAttribute("href", /map_action=map/);
  await expect(popOut).toHaveAttribute("target", "_blank");
  await expect(popOut).not.toHaveAttribute("href", /key=/);

  // AC2: expanded ↔ compact.
  await card(page).getByRole("button", { name: "Expand preview" }).click();
  await expect(card(page)).toHaveAttribute("data-size", "expanded");
  await expect.poll(async () => Math.round((await card(page).boundingBox())?.width ?? 0)).toBe(560);
  await card(page).getByRole("button", { name: "Shrink preview" }).click();
  await expect(card(page)).toHaveAttribute("data-size", "compact");

  // AC2: × closes it.
  await card(page).getByRole("button", { name: "Close map preview" }).click();
  await expect(card(page)).toHaveCount(0);

  // Google Maps opens it straight on Satellite; Escape closes it.
  const maps = stage(page).getByRole("button", { name: "Google Maps", exact: true });
  await maps.click();
  await expect(card(page).getByRole("button", { name: "Satellite", pressed: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card(page)).toHaveCount(0);
  await expect(maps).toBeFocused();
});

test("AC3: with no key there is no card and no iframe, only the new-tab links", async ({
  page,
}) => {
  const urls = await stubGoogleEmbed(page);
  await withoutGoogleKey(page);
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await ready(page);

  const street = stage(page).getByRole("link", { name: "Street View (opens in a new tab)" });
  await expect(street).toHaveAttribute("target", "_blank");
  await expect(street).toHaveAttribute(
    "href",
    /^https:\/\/www\.google\.com\/maps\/@\?api=1&map_action=pano/,
  );
  await expect(stage(page).getByRole("button", { name: "Street View", exact: true })).toHaveCount(
    0,
  );
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(card(page)).toHaveCount(0);
  expect(urls).toHaveLength(0);
  expect(errors.filter((e) => /google/i.test(e))).toEqual([]);
});
