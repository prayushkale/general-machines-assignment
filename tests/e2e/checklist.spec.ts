import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// Story 4 (PK-40), T054: open each design's checklist. Ratchadamri with a 12 m road stays legal
// (the solver caps floor area at 30,000 m²), so the Fail-with-gap case uses the narrow soi with
// Mixed use on its 8 m road, where the Slab is short of parking (decided 2026-12-06).

const dock = (page: Page) => page.getByRole("region", { name: "Designs" });
const GROUPS = /^(Fail|To settle|Pass|On drawings) \(\d+\)$/;

test.describe("a checklist for every design", () => {
  test.beforeEach(async ({ page }) => {
    await offlineBasemap(page);
    await page.goto("/");
    await tryExample(page);
  });

  test("Ratchadamri, 12 m road: each checklist opens, groups its rows and totals the floors", async ({
    page,
  }) => {
    const narrower = page.getByRole("button", { name: "Narrower road" });
    for (let i = 0; i < 18; i++) await narrower.click();
    await expect(page.getByRole("spinbutton", { name: "Road width (m)" })).toHaveValue("12");

    for (const name of ["A Slab", "B Podium + tower", "C Stepped terraces"]) {
      const card = dock(page).getByRole("button", { name: new RegExp(`^${name[0] ?? ""} `) });
      await expect(card.getByRole("img", { name: /pass, \d+ fail/ })).toBeVisible();

      const opener = dock(page).getByRole("button", { name: `Checklist for ${name}` });
      await opener.click();
      const drawer = page.getByRole("dialog", { name: `Checklist: ${name}` });
      await expect(drawer).toBeVisible();

      // Groups in order, fails first; fire, accessibility and energy on drawings; EIA a known gap.
      const groups = await drawer.getByRole("heading", { level: 3 }).allTextContents();
      const order = groups.filter((g) => GROUPS.test(g)).map((g) => g.replace(/ \(\d+\)$/, ""));
      expect(order).toEqual(
        ["Fail", "To settle", "Pass", "On drawings"].filter((g) => order.includes(g)),
      );
      expect(order).toContain("On drawings");
      await expect(drawer.getByRole("row", { name: /^Fire safety/ })).toContainText("On drawings");
      await expect(drawer.getByRole("row", { name: /^Environmental impact/ })).toContainText(
        "Known gap",
      );
      await expect(drawer.getByRole("row", { name: /^Road width/ })).toContainText("Pass");

      const total = drawer.getByRole("table", { name: "Floor stack" }).getByRole("row").last();
      await expect(total).toContainText(/Total\s*[\d,]+ m²/);

      await page.keyboard.press("Escape");
      await expect(drawer).toBeHidden();
      await expect(opener).toBeFocused();
    }
  });

  test("the example on an 8 m road: B fails, and its checklist leads with the Fail row", async ({
    page,
  }) => {
    // Until PK-57 this used the narrow-soi preset (now a domain-test fixture, where the numeric
    // parking gap is still checked). On the example an 8 m road leaves no room for the hotel.
    const width = page.getByRole("spinbutton", { name: "Road width (m)" });
    await width.fill("8");
    await expect(width).toHaveValue("8");
    const podium = dock(page).getByRole("button", { name: /^B / });
    await expect(podium).toContainText("✕ Fails");
    // A failing card leads with its fails (DESIGN §7.5).
    await expect(podium.getByRole("img", { name: /^[1-9]\d* fail, \d+ pass/ })).toBeVisible();

    await dock(page).getByRole("button", { name: "Checklist for B Podium + tower" }).click();
    const drawer = page.getByRole("dialog", { name: "Checklist: B Podium + tower" });
    const first = drawer.getByRole("heading", { level: 3 }).first();
    await expect(first).toHaveText(/^Fail \(\d+\)$/);
    await expect(drawer.getByRole("row", { name: /^Fits inside the allowed space/ })).toContainText(
      "No room is left for hotel rooms above the podium and parking.",
    );
  });

  // PK-48 (Story 12, US7-1): one CSV with every design's checklist, clauses in Thai and English.
  test("Download CSV: one row per rule per design, Thai and English clauses, named by plot and date", async ({
    page,
  }) => {
    // Each drawer's own checklist rows, so the CSV row count is checked against the UI.
    const names = ["A Slab", "B Podium + tower", "C Stepped terraces"];
    const rowsPerDesign: number[] = [];
    for (const name of names) {
      await dock(page)
        .getByRole("button", { name: `Checklist for ${name}` })
        .click();
      const d = page.getByRole("dialog", { name: `Checklist: ${name}` });
      await expect(d).toBeVisible();
      rowsPerDesign.push(await d.locator("table[role=table] tbody tr").count());
      await page.keyboard.press("Escape");
      await expect(d).toBeHidden();
    }
    await dock(page).getByRole("button", { name: "Checklist for A Slab" }).click();
    const drawer = page.getByRole("dialog", { name: "Checklist: A Slab" });

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      drawer.getByRole("button", { name: "Download CSV" }).click(),
    ]);
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const iso = `${String(today.getFullYear())}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    expect(download.suggestedFilename()).toBe(`checklist-ratchadamri-${iso}.csv`);

    const path = await download.path();
    const bytes = await readFile(path);
    expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = bytes.toString("utf8").replace(/^\uFEFF/, "");
    expect(text.split("\r\n")[0]).toBe(
      "Design,Parameter,Verdict,Test,Permitted,Proposed,Unit,Gap or note,Clause,Clause (Thai),Clause (English),Source",
    );
    const records = text.split(/\r\n(?=[ABC] )/);
    names.forEach((name, i) => {
      expect(records.filter((r) => r.startsWith(`${name},`))).toHaveLength(rowsPerDesign[i] ?? -1);
    });
    expect(text).toMatch(/[\u0E00-\u0E7F]/);
    expect(text).toContain("FAR means the total floor area");
    expect(text).toMatch(/\r\nA Slab,Road width[^,]*,Pass,≥,\d/);
    expect(rowsPerDesign.every((n) => n > 0)).toBe(true);
  });
});
