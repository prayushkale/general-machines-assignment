import { expect, test, type Locator, type Page } from "@playwright/test";
import { tryExample } from "./example.ts";

// PK-113 (spec 005): the Plot card reads as three groups, every control starts at the card's
// content edge, and no control sits less than 8 px under the one above it.

const plotCard = (page: Page) => page.getByRole("region", { name: "Plot", exact: true });

interface Box {
  name: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The card's content edge: its left border edge plus its border and left padding. */
async function contentLeft(card: Locator): Promise<number> {
  return card.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.left + el.clientLeft + parseFloat(getComputedStyle(el).paddingLeft);
  });
}

async function box(el: Locator, name: string): Promise<Box> {
  const b = await el.boundingBox();
  if (!b) throw new Error(`${name} is not visible`);
  return { name, left: b.x, right: b.x + b.width, top: b.y, bottom: b.y + b.height };
}

/** Every visible control in the card, top to bottom (radio chips by their label). */
async function controls(card: Locator): Promise<Box[]> {
  return card.evaluate((root) => {
    const picked = root.querySelectorAll<HTMLElement>(
      'button, select, input:not([type="radio"]), label:has(> input[type="radio"])',
    );
    return [...picked]
      .filter((el) => el.offsetParent !== null && !el.closest("[data-card-head]"))
      .map((el) => {
        const r = el.getBoundingClientRect();
        const label = el instanceof HTMLInputElement ? el.labels?.[0]?.textContent : null;
        const name = el.getAttribute("aria-label") ?? label ?? el.textContent.trim().slice(0, 30);
        return { name, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      })
      .sort((a, b) => a.top - b.top || a.left - b.left);
  });
}

async function openCard(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  // The Describe field shows only when the AI Worker answers (PK-71).
  await page.route("**/api/ai", (route) =>
    route.fulfill({ json: { enabled: true }, headers: { "content-type": "application/json" } }),
  );
  await page.goto("/");
  await tryExample(page);
  const card = plotCard(page);
  await expect(card.getByRole("textbox", { name: "Describe it in words" })).toBeVisible();
  return card;
}

for (const width of [1440, 375]) {
  test.describe(`PK-113 Plot card layout at ${String(width)} px`, () => {
    test("AC1: labels, controls and the recommendation start at one left edge", async ({
      page,
    }) => {
      const card = await openCard(page, width);
      const edge = await contentLeft(card);
      const firsts: [Locator, string][] = [
        [card.getByText("Describe it in words", { exact: true }), "Describe label"],
        [card.getByRole("textbox", { name: "Describe it in words" }), "Describe field"],
        [card.getByRole("button", { name: "Fill settings" }), "Fill settings"],
        [card.getByText("Search a place", { exact: true }), "Search label"],
        [card.getByRole("combobox", { name: "Search a place" }), "Search field"],
        [card.getByRole("button", { name: /^Draw (a|a new) plot$/ }), "Draw"],
        [card.getByRole("button", { name: "Find an empty lot" }), "Find an empty lot"],
        [card.getByRole("button", { name: "Undo" }), "Undo"],
        [card.getByRole("combobox", { name: "Zone rules" }), "Zone rules"],
        [card.getByRole("button", { name: "Narrower road" }), "Road stepper"],
        [card.getByRole("slider", { name: "Road width ruler" }), "Road ruler"],
        [card.getByText("Rail station within 500 m", { exact: true }), "Rail legend"],
        [card.getByText("Yes", { exact: true }), "Rail chip"],
        [card.getByText("Building type", { exact: true }), "Building legend"],
        [card.getByText("Recommend one", { exact: true }), "Building chip"],
      ];
      const off: string[] = [];
      for (const [el, name] of firsts) {
        const b = await box(el, name);
        if (Math.abs(b.left - edge) > 0.5) off.push(`${name} at ${(b.left - edge).toFixed(1)} px`);
      }
      // The recommendation line's text, not its box, is what has to line up (D4).
      const line = card.getByRole("status", { name: "Recommendation" });
      const textLeft = await line.evaluate(
        (el) => el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft),
      );
      if (Math.abs(textLeft - edge) > 0.5)
        off.push(`Recommendation at ${(textLeft - edge).toFixed(1)} px`);
      expect(off, "controls off the content edge").toEqual([]);
    });

    test("AC2/AC4: nothing touches, captions sit 4 px under, plot buttons are a grid", async ({
      page,
    }) => {
      const card = await openCard(page, width);
      const boxes = await controls(card);
      const touching: string[] = [];
      for (let i = 1; i < boxes.length; i++) {
        const b = boxes[i];
        if (!b) continue;
        // The nearest control above b that it overlaps horizontally.
        const above = boxes
          .slice(0, i)
          .filter((a) => a.bottom <= b.top + 1 && a.left < b.right && b.left < a.right)
          .sort((x, y) => y.bottom - x.bottom)[0];
        if (above && b.top - above.bottom < 7.5) {
          touching.push(`${b.name} ${(b.top - above.bottom).toFixed(1)} px under ${above.name}`);
        }
      }
      expect(touching, "controls closer than 8 px").toEqual([]);

      const fill = await box(card.getByRole("button", { name: "Fill settings" }), "Fill");
      const fillCaption = await box(card.getByRole("status", { name: "Describe result" }), "cap");
      expect(fillCaption.top - fill.bottom).toBeCloseTo(4, 0);

      const draw = await box(card.getByRole("button", { name: /^Draw (a|a new) plot$/ }), "Draw");
      const clear = await box(card.getByRole("button", { name: /Clear plot/ }), "Clear");
      const find = await box(card.getByRole("button", { name: "Find an empty lot" }), "Find");
      expect(Math.abs(draw.top - clear.top)).toBeLessThan(0.5);
      expect(Math.abs(draw.right - draw.left - (clear.right - clear.left))).toBeLessThan(1);
      expect(find.left).toBeCloseTo(draw.left, 0);
      expect(find.right).toBeCloseTo(clear.right, 0);
      expect(find.top).toBeGreaterThanOrEqual(draw.bottom + 7.5);

      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(extra).toBe(0);
    });
  });
}
