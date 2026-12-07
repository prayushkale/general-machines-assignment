import { expect, test, type Locator, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";

// PK-81: a phone held sideways. Below 1024 px the stage is 52svh, so at 844×390 it is only about
// 200 px tall, and the design dock floats over its bottom. The "No plot yet" card must fit the
// stage above the dock, every button on it must take a tap, and the zone label must not sit under it.

const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const card = (page: Page) => page.getByRole("region", { name: "No plot yet" });

async function box(el: Locator) {
  const b = await el.boundingBox();
  if (!b) throw new Error("not rendered");
  return { top: b.y, bottom: b.y + b.height, left: b.x, right: b.x + b.width };
}

/** True when a tap at the centre of `el` lands on `el` (nothing on top of it). */
function tappable(el: Locator) {
  return el.evaluate((node) => {
    const r = node.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return hit !== null && node.contains(hit);
  });
}

// Landscape phones: iPhone 14 (844×390), iPhone 14 Pro Max (932×430), iPhone SE (667×375); a short
// portrait phone with its browser bars (375×548); and windows 768–1023 px wide that are not tall
// enough for the full card between the label and the floating dock (800×640, 1000×700).
for (const [width, height] of [
  [844, 390],
  [932, 430],
  [667, 375],
  [375, 548],
  [800, 640],
  [1000, 700],
] as const) {
  test(`${String(width)}×${String(height)}: the "No plot yet" card fits the stage and every button takes a tap`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await offlineBasemap(page);
    await page.goto("/");
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
    // Measure the card at rest, after its entrance.
    await card(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));

    // The stage box the card is placed in (below 768 px the region also holds the dock list).
    const s = await card(page).evaluate((el) => {
      const r = (el as HTMLElement).offsetParent?.getBoundingClientRect();
      if (!r) throw new Error("card has no stage box");
      return { top: r.top, bottom: r.bottom };
    });
    const c = await box(card(page));
    expect(c.top).toBeGreaterThanOrEqual(s.top);
    expect(c.bottom).toBeLessThanOrEqual(s.bottom);

    // Where the dock floats over the stage, the card ends above it.
    const dock = await box(page.locator("[data-dock]"));
    if (dock.top < s.bottom) expect(c.bottom).toBeLessThanOrEqual(dock.top);

    // The zone label (PK-63) sits above the card, not under it. Below 768 px it steps aside while
    // the site chip owns the top-left corner; from 768 px nothing hides it.
    const label = stage(page).locator("[data-at-top]");
    if (width >= 768) await expect(label).toBeVisible();
    if (await label.isVisible()) {
      expect((await box(label)).bottom).toBeLessThanOrEqual(c.top);
    }

    const buttons = card(page).getByRole("button");
    expect(await buttons.count()).toBeGreaterThanOrEqual(2);
    for (const button of await buttons.all()) {
      expect(await tappable(button), await button.innerText()).toBe(true);
    }

    // And the tap works: the example loads, so the card goes.
    await card(page).getByRole("button", { name: "Try the Ratchadamri example" }).click();
    await expect(card(page)).toBeHidden();
  });
}

// PK-92: on short maps (up to 480 px tall, e.g. a phone held sideways at 844×390 or 932×430)
// the "No plot yet" card sits near the bottom and the open credits line would run behind it, so
// credits fold to ⓘ after five seconds (OSMF Attribution Guidelines §1.5.2).
for (const [width, height] of [
  [844, 390],
  [932, 430],
] as const) {
  test(`${String(width)}×${String(height)}: the map credits fold to ⓘ, clear of the "No plot yet" card`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await offlineBasemap(page);
    await page.goto("/");
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
    const credits = stage(page).locator(".maplibregl-ctrl-attrib");
    await expect(credits).toHaveClass(/maplibregl-compact-show/);
    await expect(credits).not.toHaveClass(/maplibregl-compact-show/, { timeout: 8_000 });
    await expect(credits.locator(".maplibregl-ctrl-attrib-inner")).toBeHidden();

    // The folded ⓘ is clear of the card and takes a tap, which shows the credits again.
    const info = credits.locator(".maplibregl-ctrl-attrib-button");
    const i = await box(info);
    const c = await box(card(page));
    expect(i.right <= c.left || i.left >= c.right || i.bottom <= c.top || i.top >= c.bottom).toBe(
      true,
    );
    expect(await tappable(info)).toBe(true);
    await info.click();
    await expect(credits).toHaveClass(/maplibregl-compact-show/);
  });
}

// PK-45 (DESIGN §6): at 768–1023 px the rail is a collapsible left sheet, so taller viewports
// (800×640, 1000×700, 1000×820) give the stage full height (> 480 px) and the open credits stay
// clear of the centred "No plot yet" card without needing to fold.
for (const [width, height] of [
  [800, 640],
  [1000, 700],
  [1000, 820],
] as const) {
  test(`${String(width)}×${String(height)}: full-height tablet stage keeps open credits clear of the "No plot yet" card`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await offlineBasemap(page);
    await page.goto("/");
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
    await card(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const credits = stage(page).locator(".maplibregl-ctrl-attrib");
    await expect(credits).toBeVisible();
    const cr = await box(credits);
    const c = await box(card(page));
    expect(
      cr.right <= c.left || cr.left >= c.right || cr.bottom <= c.top || cr.top >= c.bottom,
    ).toBe(true);
  });
}
