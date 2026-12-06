import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-68 (spec 002 S14): narration with captions and mute. speechSynthesis is stubbed (AC4): the
// stub records what would be spoken and plays each line as a short start → end.
const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const captions = (page: Page) => page.getByRole("status", { name: "Narration" });
const mute = (page: Page) => page.getByRole("button", { name: "Mute narration" });
const spoken = (page: Page) =>
  page.evaluate(() => (window as never as { spoken: string[] }).spoken);

async function open(page: Page): Promise<void> {
  await offlineBasemap(page);
  await page.addInitScript(() => {
    const w = window as never as { spoken: string[] };
    w.spoken = [];
    let current: SpeechSynthesisUtterance | null = null;
    const synth = {
      speak(u: SpeechSynthesisUtterance) {
        // The silent "" spoken inside the first gesture (for iOS) is not a line.
        if (u.text !== "") w.spoken.push(u.text);
        current = u;
        setTimeout(() => {
          if (current === u) u.onstart?.(new Event("start") as SpeechSynthesisEvent);
        }, 0);
        setTimeout(() => {
          if (current !== u) return;
          current = null;
          u.onend?.(new Event("end") as SpeechSynthesisEvent);
        }, 400);
      },
      cancel() {
        const u = current;
        current = null;
        u?.onend?.(new Event("end") as SpeechSynthesisEvent);
      },
      getVoices: () => [],
    };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  });
  await page.goto("/");
}

test.describe("narration (PK-68)", () => {
  test("the example speaks the plot, then the finished building, with captions", async ({
    page,
  }) => {
    await open(page);
    await expect(mute(page)).toHaveAttribute("aria-pressed", "false");
    await expect(captions(page)).toHaveAttribute("aria-live", "polite");
    await tryExample(page);
    await expect(captions(page)).toContainText("Plot chosen:");
    await expect(captions(page)).toContainText("zone พ.5 commercial");
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-build", "ready", {
      timeout: 20_000,
    });
    await expect
      .poll(() => spoken(page), { timeout: 10_000 })
      .toEqual([
        expect.stringMatching(
          /^Plot chosen: 6,400 square metres, a commercial zone, on Ratchadamri Road, 30 metres wide\.$/,
        ),
        expect.stringMatching(
          /^Building ready: .+ \d+ floors, [\d,]+ square metres, \d+% of the allowed floor area\. .+ limits it most\.$/,
        ),
      ]);
    await expect(captions(page)).toContainText("Building ready:");
  });

  test("mute stops speech, keeps captions, and is remembered after a reload", async ({ page }) => {
    await open(page);
    await mute(page).click();
    await expect(mute(page)).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(mute(page)).toHaveAttribute("aria-pressed", "true");
    await tryExample(page);
    await expect(captions(page)).toContainText("Plot chosen:");
    await page.waitForTimeout(300);
    expect(await spoken(page)).toEqual([]);
  });
});
