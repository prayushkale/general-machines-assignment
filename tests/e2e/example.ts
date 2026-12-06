import type { Page } from "@playwright/test";

/** The app starts with no plot (PK-57): load the Ratchadamri benchmark from the empty card. */
export async function tryExample(page: Page): Promise<void> {
  await page
    .getByRole("region", { name: "No plot yet" })
    .getByRole("button", { name: "Try the Ratchadamri example" })
    .click();
}
