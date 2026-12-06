import type { Page } from "@playwright/test";

/**
 * Serve a plain-haze style in place of OpenFreeMap, so E2E runs never depend on a third-party
 * host (and network failures never show up as console errors).
 */
export async function offlineBasemap(page: Page): Promise<void> {
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [{ id: "bg", type: "background", paint: { "background-color": "#e6eae8" } }],
      },
    }),
  );
}
