// The design solver (FR-030, FR-031a, FR-016; research R7, R8). For each typology it tries the
// high class (when MR 33 allows) and the low class, keeps the variant with more legal floor area,
// and lists a typology that cannot fit as failing with its reason (FR-036).
import { intersect, totalArea, union } from "../geometry/clip.ts";
import type { Envelope, EnvelopeClass } from "../geometry/envelope.ts";
import {
  EXTRA_LARGE_M2,
  HIGH_RISE_M,
  MIN_ROAD_OVER_CAP_M,
  openSpaceRequired,
  ROAD_CAP_M2,
  useCaps,
} from "../rules/limits.ts";
import { buildChecklist } from "../checklist/checklist.ts";
import { requiredParking, type ParkingRequirement } from "../rules/parking.ts";
import type { ZoneRules } from "../rules/types.ts";
import type { Assumptions } from "../scenario/assumptions.ts";
import type { ConcreteBuildingType, TypologyId } from "../scenario/scenario.ts";
import { podiumTower } from "./podiumTower.ts";
import {
  below,
  growToArea,
  SHORT_BY_M2,
  shrinkToArea,
  slicePlate,
  sliceToArea,
  type Massing,
  type MassingContext,
  type Rings,
  type Role,
} from "./plates.ts";
import { slab } from "./slab.ts";
import { useStack, type PrimaryUse } from "./stack.ts";
import { stepped } from "./stepped.ts";
import type { Design, Floor, FloorUse, Sized } from "./types.ts";

export interface SolveInput {
  plotAreaM2: number;
  roadWidthM: number;
  /** Frontage edge length: the checklist re-reads the MR 33 ข้อ 2 frontage test. */
  frontageLengthM: number;
  zone: ZoneRules;
  nearStation: boolean;
  buildingType: ConcreteBuildingType;
  assumptions: Assumptions;
  /** MR 33 ข้อ 4 inset (6 m on every edge): basements stay inside it (AC4). */
  sixMetreInset: Rings;
  /** `high` only when MR 33 ข้อ 2 allows a high-rise building. */
  envelopes: { high?: Envelope; low: Envelope };
}

export const TYPOLOGIES: readonly TypologyId[] = ["slab", "podium-tower", "stepped"];
const MASSINGS: Record<TypologyId, (ctx: MassingContext) => Massing> = {
  slab,
  "podium-tower": podiumTower,
  stepped,
};

/** A floor smaller than one parking space is not worth drawing. */
const MIN_PLATE_M2 = 30;
/** Safety stop; the plane and the floor-area cap end every stack long before this. */
const MAX_FLOORS = 200;
/** Search rounds for the parking count (research R8): at least every other round halves the
 * bracket, so 32 rounds cover 2^16 spaces, far beyond any plot. The climb to an upper bound has
 * as many again; running out of those reports the count as not settling (PK-83). */
const MAX_ROUNDS = 32;
/** Low class: every floor top stays under 23 m (MR 33 ข้อ 1). */
const LOW_CAP_M = HIGH_RISE_M - 1e-3;

export function solveDesigns(input: SolveInput): [Design, Design, Design] {
  const ctx = {
    plotAreaM2: input.plotAreaM2,
    roadWidthM: input.roadWidthM,
    frontageLengthM: input.frontageLengthM,
    zone: input.zone,
    nearStation: input.nearStation,
  };
  const [a, b, c] = TYPOLOGIES.map((t) => {
    const d = bestVariant(t, input);
    return { ...d, checklist: buildChecklist(d, ctx) };
  });
  return [a as Design, b as Design, c as Design];
}

function bestVariant(typology: TypologyId, input: SolveInput): Sized {
  const { high, low } = input.envelopes;
  const variants = (high ? [high, low] : [low]).map((env) => solveOne(typology, env, input));
  // Feasible first, then more floor area; ties keep the high class (listed first).
  variants.sort((x, y) => Number(y.feasible) - Number(x.feasible) || y.totalGfaM2 - x.totalGfaM2);
  return variants[0] as Sized;
}

/** Floor-area cap for a class: FAR, the MR 33 road cap, or under 10,000 m² for low-rise. */
function gfaCap(cls: EnvelopeClass, input: SolveInput): number {
  const far = Math.floor(input.zone.far * input.plotAreaM2 + 1e-6);
  if (cls === "low") return Math.min(far, EXTRA_LARGE_M2 - 1);
  return Math.min(far, input.roadWidthM >= MIN_ROAD_OVER_CAP_M ? Infinity : ROAD_CAP_M2);
}

interface Built {
  floors: Floor[];
  useArea: Record<PrimaryUse, number>;
  units: number;
  rooms: number;
  parking: ParkingRequirement;
  basementSpaces: number;
  podiumSpaces: number;
  levels: number;
  podiumLevels: number;
  shortfall: boolean;
  /** The stack's primary uses (above the podium). */
  primary: PrimaryUse[];
}

const useM2 = (d: Sized, use: PrimaryUse) =>
  d.floors.reduce((s, f) => (f.use === use ? s + f.areaM2 : s), 0);
/** The use a retail podium sits under, for the types whose podium must not out-size it. */
type TowerUse = "office" | "hotel";
const TOWER_USE: Partial<Record<ConcreteBuildingType, TowerUse>> = {
  "office-retail": "office",
  "hotel-retail": "hotel",
};
const TOWER_LABEL: Record<TowerUse, string> = { office: "offices", hotel: "hotel rooms" };
const mostlyRetail = (d: Sized, use: TowerUse) => useM2(d, use) < useM2(d, "retail") - 1e-6;
/** "an 8 m road", "an 11 m road", "a 12.5 m road" (one decimal at most). */
function aRoad(m: number): string {
  const w = m.toLocaleString("en-US", { maximumFractionDigits: 1 });
  return `${/^(8|1[18](\.|$))/.test(w) ? "an" : "a"} ${w} m road`;
}

/**
 * The design with the most podium floors, from `floors` down to 1, whose `use` is at least as
 * large as its shops; the 1-floor design when none is. `floors` itself is solved first and kept
 * when it already holds, so a design that was fine never changes.
 */
export function largestPodium(
  solve: (floors: number) => Sized,
  floors: number,
  use: TowerUse,
): Sized {
  let d = solve(floors);
  for (let n = floors - 1; n >= 1 && mostlyRetail(d, use); n--) d = solve(n);
  return d;
}

/**
 * Office over retail is mostly office (spec 002 § S1), and hotel over retail mostly hotel (§ S2).
 * The podium plate is the whole ground coverage, so two shop floors can out-size the use above
 * when the height plane keeps the tower short or the floor-area cap runs out (on a road under
 * 18 m, MR 33 ข้อ 2 caps it at 30,000 m², and the shops' parking counts against it too): the
 * podium drops floors (min 1) until the use above is at least as large. A working design that is
 * still mostly shops says why in a note.
 */
function solveOne(typology: TypologyId, env: Envelope, input: SolveInput): Sized {
  const withPodium = (n: number) =>
    solveStack(typology, env, { ...input, assumptions: { ...input.assumptions, podiumFloors: n } });
  const use = TOWER_USE[input.buildingType];
  if (use === undefined) return withPodium(input.assumptions.podiumFloors);
  const d = largestPodium(withPodium, input.assumptions.podiumFloors, use);
  if (!d.feasible || !mostlyRetail(d, use)) return d;
  const why =
    roadTestReason(d, use, input) ??
    (d.totalGfaM2 >= d.gfaCapM2 - 1
      ? `the floor-area cap leaves little room for ${TOWER_LABEL[use]}`
      : "the height limit caps the tower");
  return { ...d, note: `Mostly retail on ${aRoad(input.roadWidthM)}: ${why}.` };
}

/**
 * The plan's use-in-zone road test (ข้อ 22 para 2(8)/(10)) as the reason, when the design stops
 * at its threshold: "over 80 hotel rooms needs a 12 m road".
 */
function roadTestReason(d: Sized, use: TowerUse, input: SolveInput): string | undefined {
  const cap = useCaps(input.zone, input.roadWidthM, input.nearStation)[use];
  if (cap === undefined) return undefined;
  const road = `needs ${aRoad(cap.minRoadM)}`;
  if (cap.maxRooms !== undefined && (d.rooms ?? 0) >= cap.maxRooms)
    return `over ${cap.maxRooms.toLocaleString("en-US")} ${TOWER_LABEL[use]} ${road}`;
  if (cap.maxGfaM2 !== undefined && useM2(d, use) >= cap.maxGfaM2 - 1)
    return `over ${cap.maxGfaM2.toLocaleString("en-US")} m² of ${TOWER_LABEL[use]} ${road}`;
  return undefined;
}

function solveStack(typology: TypologyId, env: Envelope, input: SolveInput): Sized {
  const { plotAreaM2: area, zone, buildingType: type, assumptions: a } = input;
  const cap = gfaCap(env.class, input);
  const base = { typology, class: env.class, envelope: env, gfaCapM2: cap };
  if (env.insetPolygon.length === 0) {
    return emptyDesign(base, input, "No buildable area: the setbacks leave no room to build.");
  }

  // Ground coverage leaves the open space the largest possible building would need (R7).
  const open = openSpaceRequired(zone, type, area, cap);
  const ground = shrinkToArea(env.insetPolygon, Math.min(env.insetAreaM2, area - open.openM2));
  // Basements: inside the 6 m inset, leaving the permeable ground uncovered.
  const coverMax = area - open.permeableM2;
  let basement = shrinkToArea(input.sixMetreInset, coverMax);
  if (totalArea(union([...basement, ...ground])) > coverMax + 1e-6)
    basement = intersect(basement, ground);

  const caps = useCaps(zone, input.roadWidthM, input.nearStation);
  const useMax: Record<PrimaryUse, number> = {
    retail: caps.retail?.maxGfaM2 ?? Infinity,
    office: caps.office?.maxGfaM2 ?? Infinity,
    residential: Infinity,
    // The room cap as floor area; a shrunk plate may land SHORT_BY_M2 under its target, so the
    // allowance carries that slack or the last room is lost to rounding (80 → 79.998 → 79).
    hotel:
      caps.hotel?.maxRooms === undefined
        ? Infinity
        : (caps.hotel.maxRooms * a.hotelRoomM2) / a.efficiency + SHORT_BY_M2,
  };

  const plan0 = useStack(type, a, cap);
  const primary = plan0.tower[0]?.use ?? "retail";
  const podiumFloors = Number.isFinite(plan0.podiumFloors) ? plan0.podiumFloors : 2;
  const massing = MASSINGS[typology]({
    inset: env.insetPolygon,
    ground,
    plane: env.plane,
    capM: env.class === "low" ? LOW_CAP_M : Infinity,
    f2fPrimaryM: a.f2f[primary],
    podiumHeightM: podiumFloors * a.f2f.retail,
    gfaCapM2: cap,
  });

  /** `splitM2` sizes the Mixed split (`towerSplitM2` overrides only the tower shares, PK-98); by
   * default the floor area left once basements count. */
  const buildOnce = (spaces: number, splitM2?: number, towerSplitM2?: number): Built => {
    const floors: Floor[] = [];
    const m2 = a.parkingM2PerSpace;
    const bArea = totalArea(basement);
    const perLevel = Math.floor(bArea / m2);
    let remaining = spaces;
    let budget = cap;
    let basementSpaces = 0;
    let levels = 0;
    // Basements first, full levels; the last one only as large as its spaces need, because
    // parking counts as floor area (plan ข้อ 4) and an empty half-level would waste the cap.
    while (remaining > 0 && perLevel > 0 && levels < a.basementLevels) {
      const footprint =
        remaining < perLevel ? shrinkToArea(basement, (remaining + 1) * m2 - 1e-6) : basement;
      const areaM2 = totalArea(footprint);
      const n = Math.floor(areaM2 / m2);
      if (n === 0) break;
      levels++;
      floors.push({
        level: -levels,
        use: "parking",
        footprint,
        areaM2,
        baseM: -levels * a.f2f.parking,
        topM: -(levels - 1) * a.f2f.parking,
      });
      remaining -= n;
      basementSpaces += n;
      budget -= areaM2;
    }
    let podiumSpaces = 0;
    let podiumLevels = 0;
    const useArea: Record<PrimaryUse, number> = { retail: 0, office: 0, residential: 0, hotel: 0 };
    let z = 0;
    /** Levels above ground so far: a split level holds two floors (PK-90). */
    let above0 = 0;
    /** Footprints shrink monotonically once any floor is trimmed or shrunk: every later above-ground
     * floor (parking and uses alike) stays inside `carrier` so nothing above overhangs (PK-75, PK-95). */
    let carrier: Rings | undefined;
    const push = (use: FloorUse, footprint: Rings, areaM2: number, top: number) => {
      floors.push({ level: above0, use, footprint, areaM2, baseM: z, topM: top });
      budget -= areaM2;
    };
    /** First tower use (optionally after `after`) that still has remaining share. */
    const nextTowerUse = (after?: PrimaryUse): PrimaryUse | undefined => {
      if (after === undefined) {
        return plan.tower.find((t) => useArea[t.use] < t.targetM2 - 1e-6)?.use;
      }
      const idx = plan.tower.findIndex((t) => t.use === after);
      return idx < 0
        ? undefined
        : plan.tower.slice(idx + 1).find((t) => useArea[t.use] < t.targetM2 - 1e-6)?.use;
    };
    const plateAt = (role: Role, top: number): Rings => {
      const plate = massing.plate(role, top);
      if (!carrier) return plate;
      // Clipped only when it pokes out, so a plate that already fits keeps its identity (and
      // shrinkToArea's cache for it).
      const inside = intersect(plate, carrier);
      return totalArea(plate) - totalArea(inside) > 1e-6 ? inside : plate;
    };
    /** Floor area `use` can still stack above `zStart` inside `availBudget` and the envelope. */
    const stackArea = (
      use: PrimaryUse,
      zStart: number,
      availBudget: number,
      startCount = floors.length,
    ): number => {
      let sum = 0;
      let curZ = zStart;
      let rem = Math.min(availBudget, useMax[use] - useArea[use]);
      for (let count = startCount; count < MAX_FLOORS && rem >= MIN_PLATE_M2; count++) {
        curZ += a.f2f[use];
        const pa = totalArea(plateAt("tower", curZ));
        if (pa < MIN_PLATE_M2) break;
        const take = Math.min(pa, rem);
        sum += take;
        rem -= take;
      }
      return sum;
    };

    /**
     * The last parking floor when even trimmed it holds more spaces than are left (PK-90): mostly
     * Slab and Stepped, whose floor above takes the whole plate, but also a Podium + tower whose
     * tower is larger than the parking still needed. Parking keeps the back of the plate, just
     * large enough for its spaces, and the front goes to `use` (the next one up), as large as its
     * cap and the budget allow; the next floor stands on both. False when the front would be
     * smaller than a floor worth drawing: the floor then stays whole.
     */
    const split = (plate: Rings, use: PrimaryUse, top: number): boolean => {
      const {
        back: parking,
        front: fullFront,
        h,
      } = slicePlate(plate, env.plane, remaining * m2 + SHORT_BY_M2 + 1e-6);
      const parkingM2 = totalArea(parking);
      const n = Math.floor(parkingM2 / m2);
      if (n < remaining) return false;
      const allowed = Math.min(budget - parkingM2, useMax[use] - useArea[use]);
      if (allowed < MIN_PLATE_M2) return false;
      const whole =
        totalArea(plate) - parkingM2 <= allowed
          ? plate
          : sliceToArea(plate, env.plane, parkingM2 + allowed);
      const front = whole === plate ? fullFront : below(whole, env.plane, h);
      const frontM2 = totalArea(front);
      if (frontM2 < MIN_PLATE_M2 || frontM2 > allowed) return false;
      push("parking", parking, parkingM2, top);
      push(use, front, frontM2, top);
      useArea[use] += frontM2;
      podiumSpaces += n;
      remaining -= n;
      podiumLevels++;
      carrier = whole;
      return true;
    };

    /**
     * The last floor of a capped use (Mixed retail podium PK-95, or Mixed office tower PK-98) that
     * stops short of the plate. Shrunk on its own it would leave the floor above hanging out over
     * it. `use` keeps the front of the plate, `useM2Limit` at most, and the back goes to `next` at
     * the same level; when `next`'s cap or the floor-area budget cannot take the whole back,
     * `whole` is trimmed to what fits (setting `carrier`) so the floor above stands on both. False
     * when there is no next use or either part is smaller than a floor worth drawing.
     */
    const splitUse = (
      plate: Rings,
      use: PrimaryUse,
      useM2Limit: number,
      next: PrimaryUse | undefined,
      top: number,
    ): boolean => {
      if (next === undefined || next === use) return false;
      const nextAllowed = Math.min(budget - useM2Limit, useMax[next] - useArea[next]);
      if (nextAllowed < MIN_PLATE_M2) return false;
      const plateArea = totalArea(plate);
      const whole =
        plateArea - useM2Limit + SHORT_BY_M2 <= nextAllowed
          ? plate
          : sliceToArea(plate, env.plane, useM2Limit + nextAllowed - SHORT_BY_M2);
      const wholeArea = totalArea(whole);
      if (wholeArea - useM2Limit < MIN_PLATE_M2) return false;
      const { back, front } = slicePlate(whole, env.plane, wholeArea - useM2Limit + SHORT_BY_M2);
      const backM2 = totalArea(back);
      const frontM2 = totalArea(front);
      if (backM2 < MIN_PLATE_M2 || frontM2 < MIN_PLATE_M2) return false;
      if (frontM2 > Math.min(budget, useMax[use] - useArea[use])) return false;
      if (backM2 > Math.min(budget - frontM2, useMax[next] - useArea[next])) return false;
      push(use, front, frontM2, top);
      useArea[use] += frontM2;
      push(next, back, backM2, top);
      useArea[next] += backM2;
      if (whole !== plate) carrier = whole;
      return true;
    };

    const addFloor = (use: FloorUse, role: Role, limitM2 = Infinity): boolean => {
      if (floors.length >= MAX_FLOORS) return false;
      const top = z + a.f2f[use];
      let plate = plateAt(role, top);
      let plateArea = totalArea(plate);
      if (plateArea < MIN_PLATE_M2) return false;
      let tightened = false;
      if (use === "parking") {
        // The last parking floor only as large as its spaces need, like the last basement level
        // (PK-75), but still under the whole floor above it: that floor grows outward inside the
        // plate until it holds the spaces, so nothing above overhangs. When the grown floor is
        // over the floor-area budget, the floor above can only be what is left of the budget, so
        // grow from that instead. A floor above that takes the whole plate (Slab, Stepped) leaves
        // the trimmed floor whole, with spaces to spare: it is then split (PK-90, `split`).
        if (Math.floor(plateArea / m2) > remaining) {
          const need = (remaining + 1) * m2 - 1e-6;
          const next = nextTowerUse();
          const above = next === undefined ? [] : massing.plate("tower", top + a.f2f[next]);
          let trimmed = growToArea(above, plate, need);
          if (totalArea(trimmed) > budget)
            trimmed = growToArea(shrinkToArea(above, budget - need), plate, need);
          plate = trimmed;
          plateArea = totalArea(plate);
          tightened = true;
          if (
            next !== undefined &&
            Math.floor(plateArea / m2) > remaining &&
            split(plate, next, top)
          ) {
            above0++;
            z = top;
            return true;
          }
        }
        const n = Math.floor(plateArea / m2);
        if (n === 0 || plateArea > budget) return false;
        podiumSpaces += n;
        remaining -= n;
        podiumLevels++;
      } else {
        const legal = Math.min(budget, useMax[use] - useArea[use]);
        let allowed = Math.min(legal, limitM2);
        if (allowed < MIN_PLATE_M2) return false;
        if (plateArea > allowed && (role === "podium" || Number.isFinite(limitM2))) {
          // The last shop floor (PK-95) or capped tower use (PK-98): shrunk on its own it would
          // leave the floor above hanging out over it, so it is split, or kept whole when legal.
          const next = role === "podium" ? nextTowerUse() : nextTowerUse(use);
          if (splitUse(plate, use, allowed, next, top)) {
            above0++;
            z = top;
            return true;
          }
          // When `splitUse` refused only because `allowed` landed in the [MIN_PLATE_M2,
          // MIN_PLATE_M2 + SHORT_BY_M2) window (making `frontM2 < MIN_PLATE_M2`), stop `use` here
          // instead of promoting the entire floor to `legal` (PK-98 review I1).
          if (
            next !== undefined &&
            allowed < MIN_PLATE_M2 + SHORT_BY_M2 &&
            plateArea - allowed >= MIN_PLATE_M2
          ) {
            return false;
          }
          if (plateArea <= legal) allowed = legal;
        }
        if (plateArea > allowed) {
          plate = shrinkToArea(plate, allowed);
          plateArea = totalArea(plate);
          if (plateArea < MIN_PLATE_M2) return false;
          tightened = true;
        }
        useArea[use] += plateArea;
      }
      if (tightened) carrier = plate;
      push(use, plate, plateArea, top);
      above0++;
      z = top;
      return true;
    };

    const plan = useStack(type, a, Math.max(0, splitM2 ?? budget));
    if (towerSplitM2 !== undefined) {
      plan.tower = useStack(type, a, Math.max(0, towerSplitM2)).tower;
    }
    for (let i = 0; i < plan.podiumFloors && useArea.retail < plan.podiumTargetM2 - 1e-6; i++) {
      // The last podium floor stops at the retail share instead of overshooting it.
      if (!addFloor("retail", "podium", plan.podiumTargetM2 - useArea.retail)) break;
    }
    while (remaining > 0 && addFloor("parking", "podium"));
    const shortfall = remaining > 0;
    for (const entry of plan.tower) {
      // On failure (cap, budget or geometry) move on: the next use may still fit (other f2f).
      while (useArea[entry.use] < entry.targetM2 - 1e-6) {
        const rem = entry.targetM2 - useArea[entry.use];
        const capRem = Math.min(rem, useMax[entry.use] - useArea[entry.use]);
        // A taller partial office floor (from its share or a ข้อ 22 use cap) can push a shorter
        // condo floor past the height cap (PK-98): skip it when starting the next use immediately
        // fits more floor area in the height left.
        if (Number.isFinite(capRem) && useArea[entry.use] > 0) {
          const next = nextTowerUse(entry.use);
          if (next !== undefined && a.f2f[next] < a.f2f[entry.use]) {
            const top = z + a.f2f[entry.use];
            const pa = totalArea(plateAt("tower", top));
            if (pa > capRem && pa < budget - 1) {
              const remBudget = budget - pa;
              const nextCap = Math.min(remBudget, useMax[next] - useArea[next]);
              const floorsNeeded = Math.ceil(nextCap / pa);
              const maxTop = top + floorsNeeded * a.f2f[next];
              // O(1) fast path: if the full plate still fits when `next` finishes the budget (and
              // stays within MAX_FLOORS), splitting already uses the whole budget.
              if (
                floors.length + 2 + floorsNeeded > MAX_FLOORS ||
                totalArea(plateAt("tower", maxTop)) < pa - 1e-6
              ) {
                const withSplit = pa + stackArea(next, top, remBudget, floors.length + 2);
                if (withSplit < budget - 1 && stackArea(next, z, budget) > withSplit + 1) break;
              }
            }
          }
        }
        if (!addFloor(entry.use, "tower", rem)) break;
      }
    }

    const units = Math.floor((useArea.residential * a.efficiency) / a.condoUnitM2);
    const rooms = Math.floor((useArea.hotel * a.efficiency) / a.hotelRoomM2);
    // ข้อ 84(16) reads "พื้นที่อาคาร", every floor people use (ข้อ 5(62)): parking floors count,
    // as they do for the FAR cap (PK-83).
    const parking = requiredParking({
      residentialUnits: units,
      hotelRooms: rooms,
      retailM2: useArea.retail,
      officeM2: useArea.office,
      totalFloorAreaM2: floors.reduce((s, f) => s + f.areaM2, 0),
      heightM: z,
    });
    // Mixed: its retail share is one of the building's own uses, not just a podium under it.
    const primary: PrimaryUse[] = [
      ...(splits && plan.podiumTargetM2 > 0 ? ["retail" as const] : []),
      ...plan.tower.map((t) => t.use),
    ];
    return {
      floors,
      useArea,
      units,
      rooms,
      parking,
      basementSpaces,
      podiumSpaces,
      levels,
      podiumLevels,
      shortfall,
      primary,
    };
  };

  // Mixed: the split above is sized against the floor-area cap, but on a tight plot the massing
  // holds far less, and a podium sized from the cap can push the offices past the height limit.
  // Re-split once from the use area actually built; keep it unless it builds clearly less (1 m²:
  // when the cap binds both passes build the same area, give or take float noise).
  const usesOf = (b: Built) =>
    b.useArea.retail + b.useArea.office + b.useArea.residential + b.useArea.hotel;
  // Every Mixed split re-splits, 0 % retail included (the condo's 0 m² podium is not a split).
  const splits = type === "mixed";
  const build = (spaces: number): Built => {
    const first = buildOnce(spaces);
    if (!splits) return first;
    const u1 = usesOf(first);
    const second = buildOnce(spaces, u1);
    if (usesOf(second) >= u1 - 1) return second;
    // On Podium + tower, shrinking the podium to `u1` can build less than `first`; keep `first`'s
    // podium but still re-split the tower uses against `u1` so offices never chase the FAR cap
    // (PK-98). Only accept `retargeted` when it reaches at least `u1` (so its `u1`-sized office
    // target never overshoots its own built uses under inverted f2f, PK-98 review I3); otherwise
    // re-split once more against `usesOf(second)`.
    const retargeted = buildOnce(spaces, undefined, u1);
    if (usesOf(retargeted) >= u1 - 1 && usesOf(retargeted) >= usesOf(second) - 1) return retargeted;
    const third = buildOnce(spaces, usesOf(second));
    return usesOf(third) >= usesOf(second) - 1 ? third : second;
  };

  const { best, settled } = settleParking(
    build,
    (b) => b.basementSpaces + b.podiumSpaces,
    (b) => b.parking.required,
    (b) => b.shortfall,
  );
  return finish(base, input, best, settled);
}

/**
 * Parking ↔ floor area fixed point (R8): the smallest space count whose build places at least
 * the spaces it requires. `placed` and `required` count a build's spaces; `short` says it ran out
 * of room before placing every requested space.
 *
 * More parking leaves less floor area for uses, so the per-use requirement falls as the count
 * rises; but parking floors are floor area too, so the large-building minimum (1 per 120 m²) can
 * rise with them (PK-83). The upper bound therefore starts at the requirement with no parking
 * and climbs to each build's own requirement until one works or runs out of room. `settled` is false when
 * the count is still chasing its own floor area as it stops: the last climb raised the
 * requirement again and then ran out of room, or MAX_ROUNDS of climbing never caught up. A
 * plain shortfall (the plot cannot hold a requirement that has stopped rising) stays settled.
 *
 * Inside the bracket the slack grows almost linearly with the count, so each round tries where it
 * crosses zero, which usually ends the search in two or three builds instead of eight to ten
 * (contract G11, PK-77). A use floor gained or lost steps the requirement (and a podium parking
 * floor that cannot be split stays whole, PK-90), so the slack jumps; a round that does not halve
 * the bracket is followed by a plain halving one.
 */
export function settleParking<B>(
  build: (spaces: number) => B,
  placed: (b: B) => number,
  required: (b: B) => number,
  short: (b: B) => boolean,
): { best: B; settled: boolean } {
  const slack = (b: B) => placed(b) - required(b);
  const works = (b: B) => slack(b) >= 0;
  const none = build(0);
  if (works(none)) return { best: none, settled: true };
  let [lo, under] = [0, none];
  // A build that is not short placed at least the count it was asked for (a whole podium parking
  // floor can place more), so it requires more than that count. Climbing straight to its own
  // requirement skips only counts that rebuild the same failing floors (review: PK-83 C1).
  let hi = required(none);
  let best = build(hi);
  for (let round = 0; !works(best) && !short(best); round++) {
    if (round >= MAX_ROUNDS) return { best, settled: false };
    [lo, under] = [hi, best];
    hi = Math.max(hi + 1, required(best));
    best = build(hi);
  }
  // Out of room: still chasing if a climb ran and its last step raised the requirement again.
  if (!works(best)) return { best, settled: !(lo > 0 && required(best) > required(under)) };
  let interpolate = true;
  for (let round = 0; round < MAX_ROUNDS && hi - lo > 1; round++) {
    const width = hi - lo;
    const crossing = Math.ceil(lo + (width * -slack(under)) / (slack(best) - slack(under)));
    const mid = interpolate
      ? Math.min(hi - 1, Math.max(lo + 1, crossing))
      : Math.floor((lo + hi) / 2);
    const b = build(mid);
    if (works(b)) [hi, best] = [mid, b];
    else [lo, under] = [mid, b];
    interpolate = !interpolate || hi - lo <= width / 2;
  }
  return { best, settled: true };
}

const PRIMARY_LABEL: Record<PrimaryUse, string> = {
  hotel: "hotel rooms",
  office: "offices",
  residential: "condo units",
  retail: "shops",
};

type DesignBase = Pick<Design, "typology" | "class" | "envelope" | "gfaCapM2">;

function finish(base: DesignBase, input: SolveInput, b: Built, settled: boolean): Sized {
  const { plotAreaM2: area, zone, buildingType: type } = input;
  const floors = b.floors;
  const above = floors.filter((f) => f.level >= 0);
  const totalGfaM2 = floors.reduce((s, f) => s + f.areaM2, 0);
  const covered = totalArea(union(above.flatMap((f) => f.footprint)));
  const coveredAll = totalArea(union(floors.flatMap((f) => f.footprint)));
  const req = openSpaceRequired(zone, type, area, totalGfaM2);
  const openM2 = area - covered;
  const provided = b.basementSpaces + b.podiumSpaces;
  const usesArea = b.useArea.retail + b.useArea.office + b.useArea.residential + b.useArea.hotel;
  const parkingArea = totalGfaM2 - usesArea;
  const heightM = above.reduce((h, f) => Math.max(h, f.topM), 0);
  // No fixed point (PK-83): the other reading leaves the parking floors out of the floor area.
  // To settle only when that reading is met; when both fail it is a plain shortfall.
  const withoutParkingFloors = settled
    ? undefined
    : requiredParking({
        residentialUnits: b.units,
        hotelRooms: b.rooms,
        retailM2: b.useArea.retail,
        officeM2: b.useArea.office,
        totalFloorAreaM2: usesArea,
        heightM,
      }).required;
  const unsettled =
    withoutParkingFloors !== undefined && provided >= withoutParkingFloors
      ? { withoutParkingFloors }
      : undefined;

  let failReason: string | undefined;
  if (above.length === 0) failReason = "No floor fits inside the allowed space.";
  else if (usesArea === 0)
    failReason = "Parking fills the allowed space; no room is left for the building's uses.";
  else if (b.primary.every((u) => b.useArea[u] === 0))
    failReason = `No room is left for ${PRIMARY_LABEL[b.primary[0] ?? "retail"]} above the podium and parking.`;
  else if (unsettled)
    failReason = `Parking does not settle: each space added adds floor area that needs more (${String(b.parking.required)} needed, ${String(provided)} placed).`;
  else if (provided < b.parking.required)
    failReason = `Needs ${String(b.parking.required)} parking spaces, but only ${String(provided)} fit.`;
  else if (b.useArea.residential > 0 && b.units === 0)
    failReason = "Floor plates are too small for one condo unit.";
  else if (b.useArea.hotel > 0 && b.rooms === 0)
    failReason = "Floor plates are too small for one hotel room.";
  else if (openM2 < req.openM2 - 1e-6)
    failReason = "Not enough open space is left around the building.";
  else if (area - coveredAll < req.permeableM2 - 1e-6)
    failReason = "Not enough permeable ground is left.";

  return {
    ...base,
    floors,
    totalGfaM2,
    farUsed: totalGfaM2 / area,
    heightM,
    floorsAbove: new Set(above.map((f) => f.level)).size,
    basementLevels: b.levels,
    ...(b.useArea.residential > 0 ? { units: b.units } : {}),
    ...(b.useArea.hotel > 0 ? { rooms: b.rooms } : {}),
    parking: {
      required: b.parking.required,
      provided,
      basementSpaces: b.basementSpaces,
      podiumSpaces: b.podiumSpaces,
      areaM2: parkingArea,
      levels: b.levels,
      podiumLevels: b.podiumLevels,
      governs: b.parking.governs,
      byUse: b.parking.byUse,
      byUseM2: { retail: b.useArea.retail, office: b.useArea.office },
      largeBuildingMin: b.parking.largeBuildingMin,
      ...(unsettled ? { unsettled } : {}),
    },
    openSpace: {
      m2: openM2,
      pctOfPlot: (100 * openM2) / area,
      requiredM2: req.openM2,
      permeableM2: area - coveredAll,
      permeableRequiredM2: req.permeableM2,
    },
    feasible: failReason === undefined,
    ...(failReason === undefined ? {} : { failReason }),
  };
}

function emptyDesign(base: DesignBase, input: SolveInput, failReason: string): Sized {
  const req = openSpaceRequired(input.zone, input.buildingType, input.plotAreaM2, 0);
  return {
    ...base,
    floors: [],
    totalGfaM2: 0,
    farUsed: 0,
    heightM: 0,
    floorsAbove: 0,
    basementLevels: 0,
    parking: {
      required: 0,
      provided: 0,
      basementSpaces: 0,
      podiumSpaces: 0,
      areaM2: 0,
      levels: 0,
      podiumLevels: 0,
      governs: "by-use",
      byUse: { residential: 0, hotel: 0, retail: 0, office: 0 },
      byUseM2: { retail: 0, office: 0 },
      largeBuildingMin: null,
    },
    openSpace: {
      m2: input.plotAreaM2,
      pctOfPlot: 100,
      requiredM2: req.openM2,
      permeableM2: input.plotAreaM2,
      permeableRequiredM2: req.permeableM2,
    },
    feasible: false,
    failReason,
  };
}
