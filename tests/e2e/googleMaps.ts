import type { Page } from "@playwright/test";

// PK-105: the e2e build has a dummy Maps Embed key (playwright.config.ts), so the preview card is
// built in every run (CI has no key) and a real one in .env.local is never used.
export const DUMMY_GOOGLE_KEY = "e2e-dummy-google-maps-key";

/** Google's embed host never answered for real: a blank stand-in page, and the URLs asked for. */
export async function stubGoogleEmbed(page: Page): Promise<string[]> {
  const urls: string[] = [];
  await page.route("https://www.google.com/maps/embed/**", (route) => {
    urls.push(route.request().url());
    return route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<!doctype html><title>Embed stub</title><p>Google Maps embed stub</p>",
    });
  });
  return urls;
}

/**
 * Run this page as a keyless build: Vite bakes the key into the bundle as a string literal, so
 * blanking that literal in the served scripts is exactly an unset VITE_GOOGLE_MAPS_KEY.
 */
export async function withoutGoogleKey(page: Page): Promise<void> {
  await page.route("**/assets/*.js", async (route) => {
    const response = await route.fetch();
    // The minifier may quote it "…", '…' or `…`; blank whichever it chose.
    const body = (await response.text()).replace(
      new RegExp(`(["'\`])${DUMMY_GOOGLE_KEY}\\1`, "g"),
      "$1$1",
    );
    await route.fulfill({ response, body });
  });
}
