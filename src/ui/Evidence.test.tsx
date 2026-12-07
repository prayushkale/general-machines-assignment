// PK-46 (US5): the Rule drawer shows a crop of the source page with the cited sentence boxed.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CITES } from "../domain/rules/data/citations.ts";
import { RULESETS, type LimitRow } from "../domain/index.ts";
import { Evidence } from "./Evidence.tsx";
import { RuleDrawer } from "./RuleDrawer.tsx";

afterEach(cleanup);

describe("Evidence (gazette crop)", () => {
  it("shows the FAR crop lazily, sized before it loads, with the Thai sentence as alt text", () => {
    render(<Evidence citation={CITES.pa5Far} />);
    const img = screen.getByRole("img");
    expect(img.getAttribute("src")).toBe("/evidence/pa5Far.webp");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("alt")).toBe(CITES.pa5Far.thai);
    expect(img.getAttribute("lang")).toBe("th");
    // Width and height reserve a box at the crop's aspect ratio while it loads (DESIGN §8).
    expect(Number(img.getAttribute("width"))).toBeGreaterThan(0);
    expect(Number(img.getAttribute("height"))).toBeGreaterThan(0);
  });

  it("links the crop to the full source page", () => {
    render(<Evidence citation={CITES.pa5Far} />);
    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe(
      "/sources/bkk-comprehensive-plan-2556-gazette.pdf#page=50",
    );
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    // The link's name is the Thai sentence (alt); the caption says where it goes.
    const caption = screen.getByText(/cited sentence boxed in red/);
    expect(link.getAttribute("aria-describedby")).toBe(caption.id);
    expect(caption.textContent).toContain("Opens the full page in a new tab");
  });

  it("says so in words when the image fails to load", () => {
    render(<Evidence citation={CITES.pa5Far} />);
    act(() => {
      fireEvent.error(screen.getByRole("img"));
    });
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText(/page image could not load/i)).toBeTruthy();
    expect(screen.queryByText(/cited sentence boxed in red/)).toBeNull();
  });

  it("renders nothing for a citation without a crop", () => {
    const { container } = render(<Evidence citation={CITES.bmaParkingHotel} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("Rule drawer with evidence (AC1)", () => {
  it("shows the ข้อ 22 para 3(1) crop under the FAR citation", () => {
    const zone = RULESETS["พ.5"];
    const row: LimitRow = {
      key: "floor-area",
      ruleId: "far",
      kind: "cut",
      label: "Floor-area cap",
      meaning: "Total floor area may not exceed 10 times the land area.",
      op: "≤",
      permitted: 64_000,
      unit: "m²",
      governing: true,
      status: "in-force",
      citations: zone.farCitations,
    };
    render(<RuleDrawer row={row} onClose={() => undefined} />);
    const drawer = screen.getByRole("dialog");
    const img = within(drawer).getByRole("img", { name: CITES.pa5Far.thai });
    expect(img.getAttribute("src")).toBe("/evidence/pa5Far.webp");
  });
});
