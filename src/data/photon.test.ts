// Story 6 AC3 (T068): place search via Photon (komoot public API, TECH_RESEARCH §2). Any failure
// (offline, HTTP error, rate limit, odd answer) is a rejected promise the search box turns into
// "Search unavailable, try the example or pan the map".
import { describe, expect, it, vi } from "vitest";
import { PHOTON_URL, searchPlaces } from "./photon.ts";

const answer = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [100.5301, 13.7246] },
      properties: { name: "Silom", city: "Bangkok", country: "Thailand", osm_id: 1 },
    },
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [100.534, 13.729] },
      properties: { street: "Silom Road", district: "Bang Rak" },
    },
  ],
};

const ok = (body: unknown) =>
  vi.fn<typeof fetch>(() => Promise.resolve(new Response(JSON.stringify(body), { status: 200 })));

describe("searchPlaces", () => {
  it("asks Photon with the query, 5 results, English, biased to central Bangkok", async () => {
    const fetchFn = ok(answer);
    await searchPlaces("Silom", { fetchFn });
    const requested = fetchFn.mock.calls[0]?.[0];
    if (typeof requested !== "string") throw new Error("expected a URL string");
    const url = new URL(requested);
    expect(`${url.origin}${url.pathname}`).toBe(PHOTON_URL);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      q: "Silom",
      limit: "5",
      lang: "en",
      lat: "13.75",
      lon: "100.53",
    });
  });

  it("returns name, a short context line and [lng, lat]", async () => {
    const places = await searchPlaces("Silom", { fetchFn: ok(answer) });
    expect(places).toEqual([
      { label: "Silom", detail: "Bangkok, Thailand", lngLat: [100.5301, 13.7246] },
      { label: "Silom Road", detail: "Bang Rak", lngLat: [100.534, 13.729] },
    ]);
  });

  it("skips features without a point or a name", async () => {
    const places = await searchPlaces("x y z", {
      fetchFn: ok({
        features: [
          { geometry: { type: "LineString", coordinates: [] }, properties: { name: "A" } },
          { geometry: { type: "Point", coordinates: [100, 13] }, properties: {} },
          { geometry: { type: "Point", coordinates: [999, 13] }, properties: { name: "Bad" } },
        ],
      }),
    });
    expect(places).toEqual([]);
  });

  it("rejects on an HTTP error or a body that is not a feature collection", async () => {
    await expect(
      searchPlaces("Silom", {
        fetchFn: vi.fn<typeof fetch>(() => Promise.resolve(new Response("busy", { status: 429 }))),
      }),
    ).rejects.toThrow(/429/);
    await expect(searchPlaces("Silom", { fetchFn: ok({ nope: true }) })).rejects.toThrow();
  });

  /** A fetch that never answers; it rejects only when its signal aborts, like the real one. */
  const hanging = vi.fn<typeof fetch>(
    (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(init.signal?.reason as Error);
        });
      }),
  );

  it("gives up after its timeout, so a hung search becomes 'Search unavailable' (Stage 9 C2)", async () => {
    await expect(searchPlaces("Silom", { fetchFn: hanging, timeoutMs: 20 })).rejects.toMatchObject({
      name: "TimeoutError",
    });
  });

  it("the caller's abort still cancels it", async () => {
    const ctl = new AbortController();
    const pending = searchPlaces("Silom", { fetchFn: hanging, signal: ctl.signal });
    ctl.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
});
