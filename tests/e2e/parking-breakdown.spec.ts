import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-89: the Parking row explains its count. Ratchadamri B (Podium + tower, hotel with retail
// below, 30 m road): spaces per use, the large-building minimum and which governs, the provided
// spaces split into basement and podium, and the two readings of ข้อ 84 the app took.

const dock = (page: Page) => page.getByRole("region", { name: "Designs" });

test("Ratchadamri B: the Parking row shows its breakdown and the readings used", async ({
  page,
}) => {
  await offlineBasemap(page);
  await page.goto("/");
  await tryExample(page);
  await dock(page).getByRole("button", { name: "Checklist for B Podium + tower" }).click();
  const drawer = page.getByRole("dialog", { name: "Checklist: B Podium + tower" });
  const row = drawer.getByRole("row", { name: /^Parking/ });
  const lines = row.getByRole("listitem");
  await expect(lines).toHaveCount(3);
  await expect(lines.nth(0)).toHaveText(
    /^By use: retail [\d,]+ \([\d,]+ m² ÷ 20\) \+ hotel [\d,]+ \([\d,]+ rooms\) = [\d,]+$/,
  );
  await expect(lines.nth(1)).toHaveText(
    /^Large-building minimum: [\d,]+ \([\d,]+ m² ÷ 120\); (the per-use total governs|it governs over the per-use total)$/,
  );
  await expect(lines.nth(2)).toHaveText(
    /^Provided: [\d,]+ in the basement \+ [\d,]+ on podium floors = [\d,]+$/,
  );
  await expect(row).toContainText(
    "Readings used: the whole retail floor counts at 1 space per 20 m², and hotel spaces follow ข้อ 84(2).",
  );
});
