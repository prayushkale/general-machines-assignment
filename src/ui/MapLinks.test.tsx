// PK-105: the in-app Google Maps / Street View preview card (Maps Embed API) and its keyless
// fallback to the PK-65 new-tab links.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it } from "vitest";
import type { LngLat, Vec2 } from "../domain/index.ts";
import { MapLinks, MapPreviewCard, type PreviewTab } from "./MapLinks.tsx";

afterEach(cleanup);

const ORIGIN: LngLat = [100.5408, 13.7453];
const SQUARE: Vec2[] = [
  [0, 0],
  [20, 0],
  [20, 20],
  [0, 20],
];

/** The links and the card, wired the way Stage wires them. */
function Harness({
  apiKey,
  origin = ORIGIN,
  frontageEdge = 0,
}: {
  apiKey: string | null;
  origin?: LngLat;
  frontageEdge?: number;
}) {
  const [tab, setTab] = useState<PreviewTab | null>(null);
  const place = { origin, plot: SQUARE, frontageEdge, roadWidthM: 10 };
  return (
    <>
      <MapLinks {...place} apiKey={apiKey} preview={tab} onPreview={setTab} />
      {apiKey && tab && (
        <MapPreviewCard
          {...place}
          apiKey={apiKey}
          tab={tab}
          onTab={(t) => {
            setTab(t);
          }}
          onClose={() => {
            setTab(null);
          }}
        />
      )}
    </>
  );
}

const card = () => screen.queryByRole("region", { name: "Map preview" });
const frame = () => card()?.querySelector("iframe") ?? null;

it("AC3: with no key there are only the new-tab links, and never an iframe", () => {
  render(<Harness apiKey={null} />);
  const maps = screen.getByRole("link", { name: "Open in Google Maps (opens in a new tab)" });
  const street = screen.getByRole("link", { name: "Street View (opens in a new tab)" });
  expect(maps.getAttribute("target")).toBe("_blank");
  expect(street.getAttribute("href")).toContain("map_action=pano");
  expect(screen.queryByRole("button", { name: /Google Maps|Street View/ })).toBeNull();
  expect(card()).toBeNull();
  expect(document.querySelector("iframe")).toBeNull();
});

it("AC1: with a key the card is closed by default and opens on the tab that was clicked", () => {
  render(<Harness apiKey="AIzaKey" />);
  expect(card()).toBeNull();
  const street = screen.getByRole("button", { name: "Street View preview" });
  expect(street.getAttribute("aria-expanded")).toBe("false");
  act(() => {
    street.click();
  });
  expect(card()).toBeTruthy();
  expect(street.getAttribute("aria-expanded")).toBe("true");
  expect(frame()?.getAttribute("src")).toMatch(
    /^https:\/\/www\.google\.com\/maps\/embed\/v1\/streetview\?key=AIzaKey&location=13\.\d+,100\.\d+&heading=0&pitch=0&fov=90$/,
  );
  expect(screen.getByRole("button", { name: "Street View", pressed: true })).toBeTruthy();

  act(() => {
    screen.getByRole("button", { name: "Google Maps preview" }).click();
  });
  expect(frame()?.getAttribute("src")).toMatch(/\/maps\/embed\/v1\/view\?key=AIzaKey&center=/);
  expect(screen.getByRole("button", { name: "Satellite", pressed: true })).toBeTruthy();
});

it("AC2: the tab switch swaps the embed and the pop-out link, which never carries the key", () => {
  render(<Harness apiKey="AIzaKey" />);
  act(() => {
    screen.getByRole("button", { name: "Google Maps preview" }).click();
  });
  const popOut = () => screen.getByRole("link", { name: /Open in new tab/ });
  expect(popOut().getAttribute("href")).toContain("map_action=map");
  act(() => {
    screen.getByRole("button", { name: "Street View", pressed: false }).click();
  });
  expect(frame()?.getAttribute("src")).toContain("/embed/v1/streetview?");
  expect(popOut().getAttribute("href")).toContain("map_action=pano");
  expect(popOut().getAttribute("href")).not.toContain("key=");
  expect(popOut().getAttribute("target")).toBe("_blank");
  expect(popOut().getAttribute("rel")).toBe("noopener noreferrer");
});

it("AC2: the size toggle goes compact ↔ expanded", () => {
  render(<Harness apiKey="AIzaKey" />);
  act(() => {
    screen.getByRole("button", { name: "Google Maps preview" }).click();
  });
  expect(card()?.getAttribute("data-size")).toBe("compact");
  act(() => {
    screen.getByRole("button", { name: "Expand preview" }).click();
  });
  expect(card()?.getAttribute("data-size")).toBe("expanded");
  act(() => {
    screen.getByRole("button", { name: "Shrink preview" }).click();
  });
  expect(card()?.getAttribute("data-size")).toBe("compact");
});

it("AC2: × and Escape close the card", () => {
  render(<Harness apiKey="AIzaKey" />);
  act(() => {
    screen.getByRole("button", { name: "Google Maps preview" }).click();
  });
  act(() => {
    screen.getByRole("button", { name: "Close map preview" }).click();
  });
  expect(card()).toBeNull();

  act(() => {
    screen.getByRole("button", { name: "Street View preview" }).click();
  });
  expect(card()).toBeTruthy();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(card()).toBeNull();
});

it("AC2: Escape already handled by an inner control does not close the card", () => {
  render(<Harness apiKey="AIzaKey" />);
  act(() => {
    screen.getByRole("button", { name: "Google Maps preview" }).click();
  });
  const e = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  e.preventDefault();
  act(() => {
    document.dispatchEvent(e);
  });
  expect(card()).toBeTruthy();
});

it("AC2: the embed follows the plot when it changes", () => {
  const { rerender } = render(<Harness apiKey="AIzaKey" />);
  act(() => {
    screen.getByRole("button", { name: "Google Maps preview" }).click();
  });
  const before = frame()?.getAttribute("src");
  rerender(<Harness apiKey="AIzaKey" origin={[100.6, 13.8]} />);
  const after = frame()?.getAttribute("src");
  expect(after).not.toBe(before);
  expect(after).toContain("center=13.800000,100.600000");
});

it("the iframe is titled, lazy, and sends only the origin as referrer (key restriction)", () => {
  render(<Harness apiKey="AIzaKey" />);
  act(() => {
    screen.getByRole("button", { name: "Street View preview" }).click();
  });
  const f = frame();
  expect(f?.getAttribute("title")).toBe("Street View of the plot (Google Maps)");
  expect(f?.getAttribute("referrerpolicy")).toBe("strict-origin-when-cross-origin");
  expect(f?.getAttribute("loading")).toBe("lazy");
  expect(f?.hasAttribute("allowfullscreen")).toBe(true);
});

it("AC2: Street View turns to face the new frontage when the plot's road changes", () => {
  const { rerender } = render(<Harness apiKey="AIzaKey" />);
  act(() => {
    screen.getByRole("button", { name: "Street View preview" }).click();
  });
  expect(frame()?.getAttribute("src")).toContain("&heading=0&");
  rerender(<Harness apiKey="AIzaKey" frontageEdge={1} />);
  expect(frame()?.getAttribute("src")).toContain("&heading=270&");
});

it("focus moves into the card on open, and back to its launcher on × and Escape", () => {
  render(<Harness apiKey="AIzaKey" />);
  act(() => {
    screen.getByRole("button", { name: "Street View preview" }).click();
  });
  expect(document.activeElement).toBe(card());
  act(() => {
    screen.getByRole("button", { name: "Close map preview" }).click();
  });
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Street View preview" }));

  act(() => {
    screen.getByRole("button", { name: "Google Maps preview" }).click();
  });
  fireEvent.keyDown(document, { key: "Escape" });
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Google Maps preview" }));
});

it("a launcher toggles: clicking the tab already showing closes the card", () => {
  render(<Harness apiKey="AIzaKey" />);
  const street = screen.getByRole("button", { name: "Street View preview" });
  act(() => {
    street.click();
  });
  expect(street.getAttribute("aria-controls")).toBe("map-preview");
  act(() => {
    street.click();
  });
  expect(card()).toBeNull();
  expect(street.getAttribute("aria-expanded")).toBe("false");
  expect(street.getAttribute("aria-controls")).toBeNull();
});

it("Escape belongs to a modal drawer or the rail sheet on top: the card stays open", () => {
  render(<Harness apiKey="AIzaKey" />);
  act(() => {
    screen.getByRole("button", { name: "Google Maps preview" }).click();
  });
  for (const attrs of [{ "aria-modal": "true" }, { "data-rail-scrim": "" }]) {
    const over = document.createElement("div");
    for (const [k, v] of Object.entries(attrs)) over.setAttribute(k, v);
    document.body.append(over);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(card()).toBeTruthy();
    over.remove();
  }
  fireEvent.keyDown(document, { key: "Escape" });
  expect(card()).toBeNull();
});
