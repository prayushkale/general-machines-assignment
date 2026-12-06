// Place search (FR-003, T068) through Photon, komoot's public geocoder (TECH_RESEARCH §2: fair use,
// no SLA, so the caller debounces and a failure only shows a message). Results are biased toward
// central Bangkok but not limited to it: a plot drawn outside Bangkok gets the outside-plan notice.
import * as v from "valibot";
import type { LngLat } from "../domain/index.ts";

export const PHOTON_URL = "https://photon.komoot.io/api/";
const BIAS = { lat: "13.75", lon: "100.53" };
const LIMIT = 5;
/** No SLA: a search that hangs this long is a failure ("Search unavailable…"). */
export const SEARCH_TIMEOUT_MS = 8_000;

export interface Place {
  label: string;
  /** Short context, e.g. "Bang Rak, Bangkok". */
  detail: string;
  lngLat: LngLat;
}

const Answer = v.object({
  features: v.array(
    v.object({
      geometry: v.optional(
        v.object({ type: v.string(), coordinates: v.optional(v.array(v.unknown())) }),
      ),
      properties: v.optional(v.record(v.string(), v.unknown())),
    }),
  ),
});
const Point = v.tuple([
  v.pipe(v.number(), v.finite(), v.minValue(-180), v.maxValue(180)),
  v.pipe(v.number(), v.finite(), v.minValue(-90), v.maxValue(90)),
]);

const text = (x: unknown): string | undefined =>
  typeof x === "string" && x.trim() !== "" ? x : undefined;

export async function searchPlaces(
  query: string,
  {
    fetchFn = (input, init) => fetch(input, init),
    signal,
    timeoutMs = SEARCH_TIMEOUT_MS,
  }: { fetchFn?: typeof fetch; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, limit: String(LIMIT), lang: "en", ...BIAS });
  // The timeout rejects with a TimeoutError the caller shows as a failure; the caller's own
  // abort (a newer query) rejects with an AbortError it ignores.
  const timeout = AbortSignal.timeout(timeoutMs);
  const res = await fetchFn(`${PHOTON_URL}?${params.toString()}`, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!res.ok) throw new Error(`Photon: HTTP ${String(res.status)}`);
  const answer = v.parse(Answer, await res.json());
  const places: Place[] = [];
  for (const f of answer.features) {
    if (f.geometry?.type !== "Point") continue;
    const point = v.safeParse(Point, f.geometry.coordinates);
    const p = f.properties ?? {};
    const label = text(p["name"]) ?? text(p["street"]);
    if (!point.success || !label) continue;
    const detail = [p["district"], p["city"], p["country"]]
      .map(text)
      .filter((s): s is string => s !== undefined && s !== label)
      .join(", ");
    places.push({ label, detail, lngLat: point.output });
  }
  return places;
}
