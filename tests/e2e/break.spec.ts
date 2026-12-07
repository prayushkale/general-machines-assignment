import { expect, test, type Page } from "@playwright/test";
import { offlineBasemap } from "./basemap.ts";
import { emptyCard, emptyCardSettled, tryExample } from "./example.ts";

// Story 9 (PK-45), T082: quickstart V8 / SC-008 break suite.
// Every edge case in spec.md produces its stated message, with zero crashes or blank screens.

const plotCard = (page: Page) => page.getByRole("region", { name: "Plot", exact: true });
const stage = (page: Page) => page.getByRole("region", { name: "Map and 3D view" });
const result = (page: Page) => page.getByRole("status", { name: "Result" });
const dock = (page: Page) => page.getByRole("region", { name: "Designs" });

/** Build a valid v1 share-link fragment for an arbitrary drawn scenario. */
function makeLink(overrides: Record<string, unknown>): string {
  const base = {
    v: 1,
    presetId: null,
    plot: [
      [100.5404, 13.7449],
      [100.5412, 13.7449],
      [100.5412, 13.7457],
      [100.5404, 13.7457],
    ],
    drawing: null,
    frontageEdge: 0,
    roadWidthM: 30,
    roadWidthSource: "user",
    zoneOverride: null,
    nearStation: true,
    stationByUser: true,
    buildingType: "hotel-retail",
    assumptions: {},
    selectedDesign: "podium-tower",
    showRemoved: true,
    zone: { status: "known", code: "พ.5" },
    roadName: "Test Rd",
    roadNote: "Entered by user.",
    view: "3d",
    neighbours: "solid",
    camera: null,
    ...overrides,
  };
  const payload = Buffer.from(JSON.stringify(base), "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `/#s=${payload}`;
}

/** Local metres offset around [lng0, lat0] in Bangkok (~13.74° N). */
function rectAt(lng0: number, lat0: number, widthM: number, depthM: number): [number, number][] {
  const dLat = depthM / 2 / 111_320;
  const dLng = widthM / 2 / (111_320 * Math.cos((lat0 * Math.PI) / 180));
  return [
    [lng0 - dLng, lat0 - dLat],
    [lng0 + dLng, lat0 - dLat],
    [lng0 + dLng, lat0 + dLat],
    [lng0 - dLng, lat0 + dLat],
  ];
}

test.describe("V8 break suite (SC-008)", () => {
  let pageErrors: string[];

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await offlineBasemap(page);
  });

  test.afterEach(() => {
    expect(pageErrors, "no uncaught page errors").toEqual([]);
  });

  test("2 corners or zero area (collinear corners): Confirm is disabled and states why", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
    // PK-100 AC1: a first load draws from the "No plot yet" card.
    await emptyCardSettled(page);
    await emptyCard(page).getByRole("button", { name: "Draw a plot" }).click();
    const box = await stage(page).locator(".maplibregl-canvas").boundingBox();
    if (!box) throw new Error("no map canvas");
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.click(cx - 50, cy);
    await page.mouse.click(cx, cy);
    await expect(plotCard(page).getByRole("button", { name: "Confirm plot" })).toBeDisabled();
    await expect(plotCard(page)).toContainText("Add at least 3 corners");

    // 3rd corner collinear on the same horizontal line → zero area (spec Edge Cases).
    await page.mouse.click(cx + 50, cy);
    await expect(plotCard(page).getByRole("button", { name: "Confirm plot" })).toBeDisabled();
    await expect(plotCard(page)).toContainText("The plot has no area; move a corner");
  });

  test("crossing edges: shows fix message and keeps last valid result marked out of date", async ({
    page,
  }) => {
    await page.goto(
      makeLink({
        plot: rectAt(100.5408, 13.7453, 80, 80),
        roadWidthM: 30,
        view: "plan",
      }),
    );
    await expect(result(page)).toContainText("m²");
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-camera-idle", "true");
    const peg1 = stage(page).getByRole("button", { name: "Corner 1" });
    const peg3 = stage(page).getByRole("button", { name: "Corner 3" });
    const b1 = await peg1.boundingBox();
    const b3 = await peg3.boundingBox();
    if (!b1 || !b3) throw new Error("missing corner pegs");
    await page.mouse.move(b1.x + b1.width / 2, b1.y + b1.height / 2);
    await page.mouse.down();
    await page.mouse.move(b3.x + b3.width / 2 + 25, b3.y + b3.height / 2 + 25, { steps: 4 });
    await page.mouse.up();

    await expect(plotCard(page)).toContainText("Plot edges cross; drag a corner to fix");
    await expect(page.getByText("Out of date: fix the plot to update")).toBeVisible();
    await expect(result(page)).toBeVisible();
  });

  test("tiny plot: setbacks leave no buildable area and designs list as failing", async ({
    page,
  }) => {
    await page.goto(
      makeLink({
        plot: rectAt(100.5408, 13.7453, 5, 5),
        roadWidthM: 30,
      }),
    );
    await expect(page.getByText("Setbacks leave no buildable area").first()).toBeVisible();
    await expect(result(page)).toContainText("0 m²");
    await expect(dock(page)).toContainText("No design fits these rules. Each card says why.");
  });

  test("road blank: field is empty and required; last valid results stay marked out of date", async ({
    page,
  }) => {
    await page.goto("/");
    await tryExample(page);
    await expect(result(page)).toContainText("64,000 m²");
    const input = plotCard(page).getByRole("spinbutton", { name: "Road width (m)" });
    await input.fill("");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("Out of date: fix the plot to update")).toBeVisible();
    await expect(result(page)).toContainText("64,000 m²");
    // Restoring a valid width clears the stale banner.
    await input.fill("30");
    await input.press("Enter");
    await expect(page.getByText("Out of date: fix the plot to update")).toHaveCount(0);
  });

  test("extreme assumptions (efficiency 0 %, unit size 0): rejected in place with allowed range", async ({
    page,
  }) => {
    await page.goto("/");
    await tryExample(page);
    await expect(result(page)).toContainText("64,000 m²");

    await page.getByText(/^Assumptions \(/).click();
    await page.getByRole("button", { name: "Edit assumptions" }).click();
    const drawer = page.getByRole("dialog", { name: "Edit assumptions" });
    await expect(drawer).toBeVisible();

    const eff = drawer.getByLabel("Efficiency (net ÷ gross)");
    await eff.fill("0");
    await eff.blur();
    await expect(drawer).toContainText(/40–95|40.*95/i);

    const unit = drawer.getByLabel("Average condo unit");
    await unit.fill("0");
    await unit.blur();
    await expect(drawer).toContainText(/20–300|20.*300/i);

    await drawer.getByRole("button", { name: "Close" }).click();
    await expect(result(page)).toContainText("64,000 m²");
  });

  test("road < 10 m, road 10–18 m, and frontage < 12 m enforce their governing rules", async ({
    page,
  }) => {
    // 10 m frontage × 120 m depth (1,200 m², FAR 12,000 m²) on a 30 m road → fails MR 33
    // frontage ≥ 12 m test → low-rise only (under 10,000 m² and under 23 m).
    await page.goto(
      makeLink({
        plot: rectAt(100.5408, 13.7453, 10, 120),
        frontageEdge: 0,
        roadWidthM: 30,
      }),
    );
    await expect(result(page)).toContainText("under 10,000 m²");
    await expect(result(page)).toContainText("under 23 m");

    // 80 m × 80 m plot on a 12 m road → 30,000 m² cap (MR 33 ข้อ 2).
    // Leave the page first so the new `#s=` boots cold instead of racing hashchange → reload.
    await page.goto("about:blank");
    await page.goto(
      makeLink({
        plot: rectAt(100.5408, 13.7453, 80, 80),
        roadWidthM: 12,
      }),
    );
    await expect(result(page)).toContainText("30,000 m²");

    // Same plot on an 8 m road → low-rise only (< 10,000 m²).
    await plotCard(page).getByRole("spinbutton", { name: "Road width (m)" }).fill("8");
    await plotCard(page).getByRole("spinbutton", { name: "Road width (m)" }).press("Enter");
    await expect(result(page)).toContainText("under 10,000 m²");
  });

  test("outside Bangkok (Chiang Mai) and unsupported zone show what-if notices and still compute", async ({
    page,
  }) => {
    await page.goto(
      makeLink({
        plot: rectAt(98.985, 18.788, 60, 60),
        zone: { status: "outside" },
        roadWidthM: 20,
      }),
    );
    await expect(plotCard(page)).toContainText(
      "This plot is outside the Bangkok plan area; showing พ.5 rules as a what-if.",
    );
    await expect(result(page)).toContainText("m²");
    await expect(dock(page).locator("[data-typology]")).toHaveCount(3);

    await page.goto("about:blank");
    await page.goto(
      makeLink({
        plot: rectAt(100.5408, 13.7453, 60, 60),
        zone: { status: "known", code: "ย.4" },
        roadWidthM: 20,
      }),
    );
    await expect(plotCard(page)).toContainText(
      "This zone's rules aren't loaded; showing พ.5 rules as a what-if.",
    );
    await expect(result(page)).toContainText("m²");
  });

  test("very large plot (> 10 ha) and corner/one-road notices show cleanly with designs", async ({
    page,
  }) => {
    await page.goto(
      makeLink({
        plot: rectAt(100.5408, 13.7453, 400, 300), // 120,000 m² = 12 ha
        roadWidthM: 30,
      }),
    );
    await expect(plotCard(page)).toContainText(
      "Very large plot (over 10 ha): designs may use only part of the plot.",
    );
    await expect(plotCard(page)).toContainText(
      "One road only; corner and two-road rules are not applied.",
    );
    await expect(result(page)).toContainText("m²");
    await expect(dock(page).locator("[data-typology]")).toHaveCount(3);
  });

  test("concave plot with a very short edge computes cleanly with no crash", async ({ page }) => {
    const [p0, p1, p2, p3] = rectAt(100.5408, 13.7453, 80, 80);
    if (!p0 || !p1 || !p2 || !p3) throw new Error("expected rectangle");
    const dLng = (m: number) => m / (111_320 * Math.cos((13.7453 * Math.PI) / 180));
    const dLat = (m: number) => m / 111_320;
    const concave: [number, number][] = [
      p0,
      p1,
      [p2[0], p2[1] - dLat(30)],
      // A concave inward notch with a 1 m short edge
      [p2[0] - dLng(25), p2[1] - dLat(30)],
      [p2[0] - dLng(25), p2[1] - dLat(29)],
      [p2[0] - dLng(26), p2[1] - dLat(29)],
      [p2[0] - dLng(26), p2[1]],
      p3,
    ];
    await page.goto(makeLink({ plot: concave, roadWidthM: 20 }));
    await expect(result(page)).toContainText("m²");
    await expect(dock(page).locator("[data-typology]")).toHaveCount(3);
  });

  test("no WebGL2 and forced WEBGL_lose_context keep rules, designs and checklists working", async ({
    page,
    browser,
  }) => {
    // 1. Browser without WebGL2
    const ctx = await browser.newContext();
    const noGl = await ctx.newPage();
    noGl.on("pageerror", (err) => pageErrors.push(err.message));
    await offlineBasemap(noGl);
    await noGl.addInitScript(() => {
      const proto = HTMLCanvasElement.prototype;
      const orig = Object.getOwnPropertyDescriptor(proto, "getContext")?.value as (
        this: HTMLCanvasElement,
        ...args: unknown[]
      ) => unknown;
      Object.defineProperty(proto, "getContext", {
        value(this: HTMLCanvasElement, id: string, ...rest: unknown[]) {
          return id === "webgl2" ? null : orig.apply(this, [id, ...rest]);
        },
      });
    });
    await noGl.goto("/");
    await expect(stage(noGl).getByRole("alert")).toHaveText(
      "3D isn't available in this browser. Results are still shown.",
    );
    await plotCard(noGl).getByRole("button", { name: "Try the Ratchadamri example" }).click();
    await expect(result(noGl)).toContainText("64,000 m²");
    await dock(noGl)
      .getByRole("button", { name: /^Checklist for B / })
      .click();
    await expect(noGl.getByRole("dialog")).toBeVisible();
    await ctx.close();

    // 2. WebGL context lost mid-session
    await page.goto("/");
    await tryExample(page);
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>(".maplibregl-canvas");
      const ext = canvas?.getContext("webgl2")?.getExtension("WEBGL_lose_context");
      if (!ext) throw new Error("WEBGL_lose_context unavailable");
      (window as unknown as { __lose: WEBGL_lose_context }).__lose = ext;
      ext.loseContext();
    });
    await expect(stage(page).locator("[data-status]")).toHaveAttribute(
      "data-status",
      "context-lost",
    );
    // A live region, so screen readers announce it (the Plot card has status regions too).
    await expect(
      stage(page).getByRole("status").filter({ hasText: "3D view paused; restoring…" }),
    ).toBeVisible();
    // Results and checklist still work while 3D is lost.
    await expect(result(page)).toContainText("64,000 m²");
    await page.evaluate(() => {
      (window as unknown as { __lose: WEBGL_lose_context }).__lose.restoreContext();
    });
    await expect(stage(page).locator("[data-status]")).toHaveAttribute("data-status", "ready");
  });

  test("site data blocked shows the notice and plot + results still work", async ({ page }) => {
    await page.route("/data/manifest.json", (route) => route.abort());
    await page.goto("/");
    await tryExample(page);
    await expect(stage(page)).toContainText(
      "The surrounding city could not load; plot and results still work.",
    );
    await expect(result(page)).toContainText("64,000 m²");
    await expect(dock(page).locator("[data-typology]")).toHaveCount(3);
  });

  test("bad / fuzzed share links show the notice and load the Ratchadamri example safely", async ({
    page,
  }) => {
    const badHashes = [
      "#s=not-valid-base64!!!",
      "#s=",
      `#s=${"A".repeat(20_000)}`,
      "#s=eyJ2Ijo5OTksInBsb3QiOiI8c2NyaXB0PmFsZXJ0KDEpPC9zY3JpcHQ-In0",
    ];
    for (const hash of badHashes) {
      // Cold navigation per hash so every bad link goes through main.tsx boot cleanly.
      await page.goto("about:blank");
      await page.goto(`/${hash}`);
      await expect(page.getByRole("alert")).toContainText(
        "This link could not be read. Showing the Ratchadamri example instead.",
      );
      await expect(result(page)).toContainText("64,000 m²");
    }
  });
});
