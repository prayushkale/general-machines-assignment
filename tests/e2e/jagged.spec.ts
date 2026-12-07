import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-93: a 100-corner jagged plot took about 2 s to evaluate on the main thread, so opening it
// (saved session or share link) froze the tab. The engine now runs in a Web Worker: the page
// stays responsive while "Recommend one" compares the five types, and the result still arrives.
const KEY = "bb:session:v1";
/**
 * How much longer the longest main-thread task may be when booting the jagged plot than when
 * booting the 4-corner example in the same page. Page start-up and map rendering alone make tasks
 * of 300–600 ms in headless Chrome (software WebGL), so the bar is relative and wide; with the
 * engine on the main thread this plot added well over that (see the PR for the measurements).
 */
const EXTRA_MS = 800;

declare global {
  interface Window {
    longTasks: number[];
  }
}

const longest = (page: Page) =>
  page.evaluate(() => (window.longTasks.length > 0 ? Math.max(...window.longTasks) : 0));

test.beforeEach(async ({ page }) => {
  await offlineBasemap(page);
});

test("a saved 100-corner jagged plot opens without freezing the tab", async ({ page }) => {
  await page.goto("/");
  await tryExample(page);
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k) ?? "", KEY))
    .toContain('"plot"');
  const saved = JSON.parse(
    (await page.evaluate((k) => localStorage.getItem(k), KEY)) ?? "{}",
  ) as Record<string, unknown> & { plot: [number, number][] };

  // Every page load from here on records its main-thread tasks over 50 ms.
  await page.addInitScript(() => {
    window.longTasks = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.longTasks.push(e.duration);
    }).observe({ type: "longtask", buffered: true });
  });
  const stage = page.locator("[data-status]");

  // Baseline: the saved example (4 corners) boots.
  await page.goto("/");
  await expect(stage).toHaveAttribute("data-plot-corners", "4");
  await expect(stage).toHaveAttribute("data-status", "ready");
  const example = await longest(page);

  // The saved session turned into the PK-93 star (0.05° across, under PK-44's 0.1° limit): 100
  // corners alternating between two radii,
  // on "Recommend one" (five building types). Seeded before the app boots, once: the page saves
  // its own session as it unloads.
  const [cx, cy] = saved.plot[0] as [number, number];
  const corners = Array.from({ length: 100 }, (_, i) => {
    const a = (2 * Math.PI * i) / 100;
    const r = (i % 2 ? 0.3 : 1) * 0.025;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  const star = {
    ...saved,
    presetId: null,
    plot: corners,
    frontageEdge: 0,
    buildingType: "recommend",
  };
  await page.addInitScript(
    ([k, json]) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem(k, json);
        sessionStorage.setItem("seeded", "1");
      }
    },
    [KEY, JSON.stringify(star)] as const,
  );
  await page.goto("/");
  // The stage draws the plot from its result, which the worker sends when all five types are in.
  await expect(stage).toHaveAttribute("data-plot-corners", "100", { timeout: 30_000 });
  const line = page
    .getByRole("region", { name: "Plot", exact: true })
    .getByRole("status", { name: "Recommendation" });
  await expect(line).not.toHaveText("Comparing building types…", { timeout: 30_000 });
  await expect(line).not.toBeEmpty();
  const jagged = await longest(page);

  console.info(
    `PK-93 longest main-thread task: example ${String(example)} ms, jagged ${String(jagged)} ms`,
  );
  expect(jagged).toBeLessThan(example + EXTRA_MS);
});
