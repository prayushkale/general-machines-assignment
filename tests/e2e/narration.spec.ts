import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { tryExample } from "./example.ts";

// PK-68 (spec 002 S14): narration with captions and mute. speechSynthesis is stubbed (AC4): the
// stub records what would be spoken and plays each line as a short start → end. Web Audio is
// wrapped to count the tones the sound effects (PK-69) play.
// PK-91 (spec 003 S17): sound starts muted; turning it on is remembered.
const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const captions = (page: Page) => page.getByRole("status", { name: "Narration" });
const mute = (page: Page) => page.getByRole("button", { name: "Mute narration" });
const spoken = (page: Page) =>
  page.evaluate(() => (window as never as { spoken: string[] }).spoken);
const tones = (page: Page) => page.evaluate(() => (window as never as { tones: number }).tones);

async function open(page: Page, opts: { blockStorage?: boolean } = {}): Promise<void> {
  await offlineBasemap(page);
  await page.addInitScript(
    ({ blockStorage }) => {
      const w = window as never as { spoken: string[]; tones: number };
      w.spoken = [];
      w.tones = 0;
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
      const Real = window.AudioContext;
      class Counting extends Real {
        override createOscillator(): OscillatorNode {
          w.tones += 1;
          return super.createOscillator();
        }
      }
      Object.defineProperty(window, "AudioContext", { value: Counting, configurable: true });
      if (blockStorage) {
        // Like a browser that blocks site data: touching localStorage throws.
        Object.defineProperty(window, "localStorage", {
          configurable: true,
          get() {
            throw new DOMException("The operation is insecure.", "SecurityError");
          },
        });
      }
    },
    { blockStorage: opts.blockStorage ?? false },
  );
  await page.goto("/");
}

const PLOT_SPEECH =
  /^Plot chosen: 6,400 square metres, a commercial zone, on Ratchadamri Road, 30 metres wide\.$/;
const BUILD_SPEECH =
  /^Building ready: .+ \d+ floors, [\d,]+ square metres, \d+% of the allowed floor area\. .+ limits it most\.$/;

async function buildingReady(page: Page): Promise<void> {
  await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-build", "ready", {
    timeout: 20_000,
  });
}

test.describe("narration (PK-68, PK-91)", () => {
  test("S17 AC1/AC2: a first visit opens muted; the example speaks nothing but shows captions", async ({
    page,
  }) => {
    await open(page);
    await expect(mute(page)).toHaveAttribute("aria-pressed", "true");
    // AC6: still the one Mute button for narration and sound effects.
    await expect(page.getByRole("button", { name: /mute|sound/i })).toHaveCount(1);
    await expect(captions(page)).toHaveAttribute("aria-live", "polite");
    await tryExample(page);
    await expect(captions(page)).toContainText("Plot chosen:");
    await expect(captions(page)).toContainText("zone พ.5 commercial");
    await buildingReady(page);
    await expect(captions(page)).toContainText("Building ready:");
    await page.waitForTimeout(500);
    expect(await spoken(page)).toEqual([]);
    expect(await tones(page)).toBe(0);
  });

  test("S17 AC3: unmuting is remembered; after a reload the example speaks the plot, then the building", async ({
    page,
  }) => {
    await open(page);
    await mute(page).click();
    await expect(mute(page)).toHaveAttribute("aria-pressed", "false");
    await page.reload();
    await expect(mute(page)).toHaveAttribute("aria-pressed", "false");
    await tryExample(page);
    await expect(captions(page)).toContainText("Plot chosen:");
    await buildingReady(page);
    await expect
      .poll(() => spoken(page), { timeout: 10_000 })
      .toEqual([expect.stringMatching(PLOT_SPEECH), expect.stringMatching(BUILD_SPEECH)]);
    await expect(captions(page)).toContainText("Building ready:");
    await expect.poll(() => tones(page), { timeout: 10_000 }).toBeGreaterThan(0);
  });

  test("S17 AC3: muting again stops speech, keeps captions, and is remembered", async ({
    page,
  }) => {
    await open(page);
    await mute(page).click();
    await page.reload();
    await expect(mute(page)).toHaveAttribute("aria-pressed", "false");
    await mute(page).click();
    await expect(mute(page)).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(mute(page)).toHaveAttribute("aria-pressed", "true");
    await tryExample(page);
    await expect(captions(page)).toContainText("Plot chosen:");
    await page.waitForTimeout(300);
    expect(await spoken(page)).toEqual([]);
  });

  test("S17 AC5: with saved data blocked every visit opens muted, and unmuting works for the visit", async ({
    page,
  }) => {
    await open(page, { blockStorage: true });
    await expect(mute(page)).toHaveAttribute("aria-pressed", "true");
    await mute(page).click();
    await expect(mute(page)).toHaveAttribute("aria-pressed", "false");
    await tryExample(page);
    await expect
      .poll(() => spoken(page), { timeout: 10_000 })
      .toContainEqual(expect.stringMatching(PLOT_SPEECH));
    await page.reload();
    await expect(mute(page)).toHaveAttribute("aria-pressed", "true");
  });
});
