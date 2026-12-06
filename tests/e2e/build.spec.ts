import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-67 (spec 002 S13): the cinematic build plays for a new place and from "Replay build", not
// on what-if tweaks; any key or click lands it; reduced motion lands it at once; each landing
// fires a "build-ready" window event (for narration).
const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const stageState = (page: Page) => stage(page).locator("[data-status]");
const replay = (page: Page) => stage(page).getByRole("button", { name: "Replay build" });
const readyCount = (page: Page) =>
  page.evaluate(() => (window as never as { built: string[] }).built.length);

async function open(page: Page): Promise<void> {
  await offlineBasemap(page);
  await page.addInitScript(() => {
    const w = window as never as { built: string[] };
    w.built = [];
    window.addEventListener("build-ready", (e) => {
      w.built.push((e as CustomEvent<{ key: string }>).detail.key);
    });
  });
  await page.goto("/");
  await tryExample(page);
  await expect(stageState(page)).toHaveAttribute("data-build", "ready", { timeout: 20_000 });
}

test.describe("cinematic build (PK-67)", () => {
  test("the example builds once; Replay builds again in 3D; a what-if tweak does not", async ({
    page,
  }) => {
    await open(page);
    expect(await page.evaluate(() => (window as never as { built: string[] }).built)).toEqual([
      "ratchadamri",
    ]);
    await stage(page)
      .getByRole("group", { name: "View" })
      .getByRole("button", { name: "Plan" })
      .click();
    await replay(page).click();
    await expect(stageState(page)).toHaveAttribute("data-view", "3d");
    // data-build still says "ready" from the first build until the replay's first frame.
    await expect.poll(() => readyCount(page), { timeout: 10_000 }).toBe(2);

    const road = page.getByRole("spinbutton", { name: "Road width (m)" });
    await road.fill("24");
    await road.press("Tab");
    await expect(page.getByRole("region", { name: "Designs" })).toBeVisible();
    await page.waitForTimeout(500);
    expect(await readyCount(page)).toBe(2);
  });

  test("a key lands the build at once", async ({ page }) => {
    await open(page);
    await replay(page).click();
    await expect(stageState(page)).toHaveAttribute("data-build", "playing");
    await page.keyboard.press("Shift");
    // Well inside the ~3 s the build takes when left to play.
    await expect(stageState(page)).toHaveAttribute("data-build", "ready", { timeout: 1_000 });
  });

  test("reduced motion: the build lands without playing", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await replay(page).click();
    // Never "playing": the replay lands on its first frame.
    await expect.poll(() => readyCount(page), { timeout: 1_000 }).toBe(2);
  });
});
