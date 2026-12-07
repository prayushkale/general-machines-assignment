// PK-106 (spec 004 §S7, tests first): the Empty-Lots Review state. Decisions per lot (Free / Not
// free / Skip), undo, the quick filter, counts, persistence under `bb:lot-review:v1` (AC3) and
// the export of the Free lots only (AC4).
import { describe, expect, it } from "vitest";
import * as v from "valibot";
import { VacantLotsSchema, type VacantLotCollection } from "../data/schemas.ts";
import {
  EMPTY_REVIEW,
  REVIEW_KEY,
  currentLot,
  decide,
  exportVerified,
  isReviewMode,
  loadReview,
  reviewCounts,
  saveReview,
  setFilter,
  undo,
  type ReviewData,
} from "./lotReview.ts";

/** Lots are saved under their OSM way (here way/101 … way/105 for ids 1 … 5). */
const K = (id: number) => `way/${String(100 + id)}`;
const IDS = [1, 2, 3, 4, 5].map(K);

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => {
      m.clear();
    },
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => {
      m.delete(k);
    },
    setItem: (k, val) => {
      m.set(k, val);
    },
  };
}

const lots: VacantLotCollection = {
  type: "FeatureCollection",
  features: [1, 2, 3, 4, 5].map((id) => ({
    type: "Feature" as const,
    properties: { id, osm: `way/${String(100 + id)}`, kind: "brownfield" as const },
    geometry: {
      type: "Polygon" as const,
      coordinates: [
        [
          [100.54, 13.74],
          [100.541, 13.74],
          [100.541, 13.741],
          [100.54, 13.74],
        ],
      ],
    },
  })),
};

describe("isReviewMode (AC1)", () => {
  it("is on only with ?review-lots=1", () => {
    expect(isReviewMode("?review-lots=1")).toBe(true);
    expect(isReviewMode("?a=b&review-lots=1")).toBe(true);
    expect(isReviewMode("")).toBe(false);
    expect(isReviewMode("?review-lots=0")).toBe(false);
    expect(isReviewMode("?review-lots")).toBe(false);
  });
});

describe("triage (AC3)", () => {
  it("starts on the first lot, unreviewed filter, nothing counted", () => {
    expect(currentLot(EMPTY_REVIEW, IDS)).toBe(K(1));
    expect(reviewCounts(EMPTY_REVIEW, IDS)).toEqual({
      total: 5,
      reviewed: 0,
      free: 0,
      notFree: 0,
      skipped: 0,
    });
  });

  it("Free / Not free / Skip record the decision and move to the next unreviewed lot", () => {
    let d = decide(EMPTY_REVIEW, IDS, "free");
    expect(currentLot(d, IDS)).toBe(K(2));
    d = decide(d, IDS, "not-free");
    d = decide(d, IDS, "skip");
    expect(currentLot(d, IDS)).toBe(K(4));
    expect(d.decisions).toEqual({ [K(1)]: "free", [K(2)]: "not-free", [K(3)]: "skip" });
    expect(reviewCounts(d, IDS)).toEqual({
      total: 5,
      reviewed: 3,
      free: 1,
      notFree: 1,
      skipped: 1,
    });
  });

  it("with every lot reviewed the unreviewed filter has no current lot", () => {
    let d: ReviewData = EMPTY_REVIEW;
    for (let k = 0; k < IDS.length; k++) d = decide(d, IDS, "not-free");
    expect(currentLot(d, IDS)).toBeNull();
    expect(decide(d, IDS, "free")).toBe(d);
  });

  it("Undo goes back to the last decided lot and restores what it was before", () => {
    let d = decide(EMPTY_REVIEW, IDS, "free");
    d = decide(d, IDS, "not-free");
    d = undo(d, IDS);
    expect(currentLot(d, IDS)).toBe(K(2));
    expect(d.decisions).toEqual({ [K(1)]: "free" });
    // Re-deciding a lot under "All", then undoing, brings the earlier decision back.
    d = setFilter(d, IDS, "all");
    d = { ...d, current: K(1) };
    d = decide(d, IDS, "not-free");
    expect(d.decisions[K(1)]).toBe("not-free");
    d = undo(d, IDS);
    expect(d.decisions[K(1)]).toBe("free");
    expect(currentLot(d, IDS)).toBe(K(1));
  });

  it("Undo passes over lots that are no longer in the file", () => {
    let d = decide(EMPTY_REVIEW, IDS, "free"); // way/101
    d = decide(d, IDS, "free"); // way/102
    d = undo(
      d,
      IDS.filter((k) => k !== K(2)),
    );
    expect(d.decisions).toEqual({ [K(2)]: "free" });
    expect(d.history).toEqual([]);
    expect(d.current).toBe(K(1));
  });

  it("decisions follow the OSM way, not the id, when the file is re-numbered", () => {
    const d = decide(EMPTY_REVIEW, IDS, "free"); // way/101 = id 1
    // A re-run snapshot gave way/101 id 2 (a new way sorted in before it).
    const renumbered = {
      ...lots,
      features: lots.features.map((f) => ({
        ...f,
        properties: { ...f.properties, id: f.properties.id + 1 },
      })),
    };
    expect(exportVerified(renumbered, d, new Date()).features.map((f) => f.properties.osm)).toEqual(
      [K(1)],
    );
  });

  it("Undo with nothing to undo changes nothing", () => {
    expect(undo(EMPTY_REVIEW, IDS)).toBe(EMPTY_REVIEW);
  });

  it("Undo shows the lot even when it leaves the filter (falls back to All)", () => {
    let d = decide(EMPTY_REVIEW, IDS, "free");
    d = setFilter(d, IDS, "free");
    // Undoing lot 1's Free makes it unreviewed, which the Free filter would hide.
    d = undo(d, IDS);
    expect(currentLot(d, IDS)).toBe(K(1));
    expect(d.filter).toBe("all");
  });

  it("the filter picks which lots are stepped through", () => {
    let d = decide(EMPTY_REVIEW, IDS, "free"); // 1
    d = decide(d, IDS, "not-free"); // 2
    d = decide(d, IDS, "free"); // 3
    d = setFilter(d, IDS, "free");
    expect(currentLot(d, IDS)).toBe(K(1));
    // Confirming a Free lot moves to the next Free one, wrapping round.
    d = decide(d, IDS, "free");
    expect(currentLot(d, IDS)).toBe(K(3));
    d = decide(d, IDS, "free");
    expect(currentLot(d, IDS)).toBe(K(1));
    d = setFilter(d, IDS, "not-free");
    expect(currentLot(d, IDS)).toBe(K(2));
    d = setFilter(d, IDS, "all");
    expect(currentLot(d, IDS)).toBe(K(2));
    d = setFilter(d, IDS, "unreviewed");
    expect(currentLot(d, IDS)).toBe(K(4));
  });

  it("ignores decisions for lots no longer in the file", () => {
    const d: ReviewData = { ...EMPTY_REVIEW, decisions: { [K(99)]: "free", [K(1)]: "skip" } };
    expect(reviewCounts(d, IDS)).toMatchObject({ reviewed: 1, free: 0, skipped: 1 });
  });
});

describe("persistence (AC3)", () => {
  it("round-trips through localStorage under bb:lot-review:v1", () => {
    const storage = memoryStorage();
    const d = decide(decide(EMPTY_REVIEW, IDS, "free"), IDS, "skip");
    saveReview(storage, d);
    expect(storage.getItem(REVIEW_KEY)).not.toBeNull();
    expect(REVIEW_KEY).toBe("bb:lot-review:v1");
    expect(loadReview(storage)).toEqual(d);
  });

  it("starts empty when nothing is saved, or the saved value is broken", () => {
    const storage = memoryStorage();
    expect(loadReview(storage)).toEqual(EMPTY_REVIEW);
    storage.setItem(REVIEW_KEY, "{not json");
    expect(loadReview(storage)).toEqual(EMPTY_REVIEW);
    storage.setItem(REVIEW_KEY, JSON.stringify({ decisions: { [K(1)]: "maybe" } }));
    expect(loadReview(storage)).toEqual(EMPTY_REVIEW);
  });

  it("works without storage (private mode), and says the save did not happen", () => {
    expect(loadReview(null)).toEqual(EMPTY_REVIEW);
    expect(saveReview(null, EMPTY_REVIEW)).toBe(false);
    const full = memoryStorage();
    full.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    expect(saveReview(full, EMPTY_REVIEW)).toBe(false);
    expect(saveReview(memoryStorage(), EMPTY_REVIEW)).toBe(true);
  });
});

describe("exportVerified (AC4)", () => {
  it("keeps only the Free lots, adds verifiedAt, and passes the lots schema", () => {
    let d = decide(EMPTY_REVIEW, IDS, "free"); // 1
    d = decide(d, IDS, "not-free"); // 2
    d = decide(d, IDS, "skip"); // 3
    d = decide(d, IDS, "free"); // 4
    const out = exportVerified(lots, d, new Date("2026-12-07T10:00:00Z"));
    expect(out.features.map((f) => f.properties.id)).toEqual([1, 4]);
    expect(out.verifiedAt).toBe("2026-12-07T10:00:00.000Z");
    expect(v.safeParse(VacantLotsSchema, JSON.parse(JSON.stringify(out))).success).toBe(true);
  });
});
