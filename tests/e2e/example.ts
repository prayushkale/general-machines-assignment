import { expect, type Locator, type Page } from "@playwright/test";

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

/** The example's first result: five worker evaluations ("Recommend one"), slower under the
 * parallel e2e run than the 5 s default allows. */
export const EXAMPLE_RESULT_MS = 15_000;

/** The app starts with no plot (PK-57): load the Ratchadamri benchmark from the empty card, and
 * wait for its result. The example is on "Recommend one" (PK-101): its first result comes after
 * all five types are compared, and a step taken before then races the build's camera move. */
export async function tryExample(page: Page): Promise<void> {
  await emptyCardSettled(page);
  await emptyCard(page).getByRole("button", { name: "Try the Ratchadamri example" }).click();
  await expect(page.locator('[aria-label="Recommendation"]')).toHaveText(/floor area|fits/, {
    timeout: EXAMPLE_RESULT_MS,
  });
}
