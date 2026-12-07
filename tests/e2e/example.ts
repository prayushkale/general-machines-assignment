import type { Locator, Page } from "@playwright/test";

/** The empty stage card (PK-57): "No plot yet", with "Try the Ratchadamri example". */
export function emptyCard(page: Page): Locator {
  return page.getByRole("region", { name: "No plot yet" });
}

/**
 * Wait for the empty card's entrance animation (`emptyIn`, 420 ms) to end. While it moves, its
 * buttons are "not stable", and Playwright's click retries scroll the page to reach them
 * (PK-76: scrollY 279 at 375 px). Only the card's own animations: its art loops forever.
 */
export async function emptyCardSettled(page: Page): Promise<void> {
  await emptyCard(page).evaluate((card) =>
    Promise.all(card.getAnimations().map((a) => a.finished.catch(() => undefined))),
  );
}

/** The app starts with no plot (PK-57): load the Ratchadamri benchmark from the empty card. */
export async function tryExample(page: Page): Promise<void> {
  await emptyCardSettled(page);
  await emptyCard(page).getByRole("button", { name: "Try the Ratchadamri example" }).click();
}
