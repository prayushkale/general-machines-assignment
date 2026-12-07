// Stage overlays (DESIGN §7.4, T035): height callouts on the envelope, the road-name label, a
// north arrow, Plan|3D, recentre, (3D only) Neighbours Solid / Ghost / Off (PK-62), Map / Satellite
// and the Google Maps / Street View links (PK-65). All sit on raised chips. Labels follow the 3D view by projecting their anchors every frame and moving
// the chip through a ref (no React re-render).
// chipLayout keeps them inside the stage, off the controls and off each other.
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { heightAt, type Design, type Vec2 } from "../domain/index.ts";
import type { HighlightKey } from "../map/highlight.ts";
import type { StageMap, ViewMode } from "../map/maplibre.ts";
import type { Projector } from "../map/threeLayer.ts";
import type { NeighboursMode, OkEvaluation } from "../state/store.ts";
import { layoutChips, type ChipRequest, type Rect } from "./chipLayout.ts";
import { fmtFloors, fmtHeight, fmtNumber } from "./format.ts";
import styles from "./Stage.module.css";
import { printLabel, Segmented, Tooltip } from "./craft/primitives.tsx";

type Point3 = readonly [number, number, number];

interface Anchor {
  id: string;
  text: string;
  at: Point3;
}

/** Callout anchors in local metres: street-side line, back line, then the road name (the
 * road label gives way to the height callouts when they collide). */
function anchors(
  e: OkEvaluation,
  roadName: string,
  roadWidthM: number,
  design: Design | null,
): Anchor[] {
  const { ccwLocal, frontageEdge } = e.plot;
  const env = e.envelope;
  const a = ccwLocal[frontageEdge] as Vec2;
  const b = ccwLocal[(frontageEdge + 1) % ccwLocal.length] as Vec2;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, ny] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len]; // into the plot
  const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const road: Anchor = {
    id: "road",
    text: roadName,
    at: [mx - (nx * roadWidthM) / 2, my - (ny * roadWidthM) / 2, 0],
  };
  if (env.insetPolygon.length === 0) return [road];
  const list: Anchor[] = [];

  const s = env.setbacksM[frontageEdge] ?? 0;
  list.push({
    id: "street",
    text: `${fmtNumber(env.streetLineHeightM)} m at the street-side line`,
    at: [mx + nx * s, my + ny * s, env.streetLineHeightM],
  });

  let top: Point3 = [mx, my, 0];
  for (const part of env.parts) {
    for (const p of part.ring) {
      const h = part.roof === "cap" ? (env.flatCapM ?? 0) : heightAt(env.plane, p);
      if (h > top[2]) top = [p[0], p[1], h];
    }
  }
  list.push({
    id: "back",
    text:
      env.flatCapM === undefined
        ? `${fmtNumber(Math.floor(env.backLineHeightM + 1e-6))} m at the back`
        : `Under ${fmtNumber(env.flatCapM)} m (low-rise rules)`,
    at: top,
  });
  // The selected design: floor count and height, at the middle of its top floor (Story 3 AC1).
  const topFloor = design?.floors.reduce<Design["floors"][number] | null>(
    (best, f) => (f.level >= 0 && (best === null || f.topM >= best.topM) ? f : best),
    null,
  );
  const ring = topFloor?.footprint[0];
  if (design && topFloor && ring && ring.length > 0) {
    const cx = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
    const cy = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
    list.push({
      id: "design",
      text: `${fmtFloors(design.floorsAbove)} · ${fmtHeight(design.heightM)}${design.feasible ? "" : " · fails"}`,
      at: [cx, cy, topFloor.topM],
    });
  }
  list.push(road);
  return list;
}

/** PK-104: the geometric cut row under the pointer or keyboard focus, and its element. */
export interface HoveredCut {
  key: HighlightKey;
  row: HTMLElement;
}

/** The leader's draw-in (DESIGN §2, §9); instant with reduced motion (AC5). */
const LEADER_DRAW_MS = 180;
const DOT_R = 2.5;
const round = (n: number) => String(Math.round(n * 10) / 10);

/**
 * PK-104 (DESIGN §2): lights the faces the hovered cut governs and draws a 1 px --limit leader
 * line, with a dot at each end, from the row's right edge to the faces' centroid projected to
 * the screen. It spans the rail and the stage, so it is a fixed full-window SVG in a portal,
 * moved every map frame through refs (no React re-render) and never catching the pointer.
 */
export function Leader({
  stageMap,
  hovered,
  origin,
}: {
  stageMap: StageMap;
  hovered: HoveredCut | null;
  /** The element the projector's coordinates are relative to (the stage's label area). */
  origin?: RefObject<HTMLElement | null>;
}) {
  const key = hovered?.key ?? null;
  const svg = useRef<SVGSVGElement>(null);
  const line = useRef<SVGLineElement>(null);
  const from = useRef<SVGCircleElement>(null);
  const to = useRef<SVGCircleElement>(null);

  useEffect(() => {
    stageMap.setHighlight(key);
  }, [stageMap, key]);
  // Unmounted (plot cleared, stage gone): nothing stays lit.
  useEffect(
    () => () => {
      stageMap.setHighlight(null);
    },
    [stageMap],
  );

  useEffect(() => {
    if (!hovered) return;
    const el = line.current;
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (el && !reduced && typeof el.animate === "function") {
      el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
        duration: LEADER_DRAW_MS,
        easing: "cubic-bezier(0.2, 0, 0, 1)",
      });
    }
    let last: Projector | null = null;
    const draw = (project: Projector) => {
      last = project;
      const box = svg.current;
      if (!box) return;
      const at = stageMap.highlightAnchor();
      const end = at ? project(at) : null;
      const r = hovered.row.getBoundingClientRect();
      const o = origin?.current?.getBoundingClientRect();
      const [x1, y1] = [r.right, r.top + r.height / 2];
      const [x2, y2] = end ? [(o?.left ?? 0) + end.x, (o?.top ?? 0) + end.y] : [0, 0];
      // Both ends must be on screen, and the far end on the visible stage: on a phone the
      // rail and stage stack, so the stage can be scrolled away while a row is focused.
      const [vw, vh] = [window.innerWidth, window.innerHeight];
      const onScreen = (x: number, y: number) => x >= 0 && y >= 0 && x <= vw && y <= vh;
      const onStage =
        !o || (x2 >= o.left && x2 <= o.left + o.width && y2 >= o.top && y2 <= o.top + o.height);
      if (
        !end ||
        r.width === 0 ||
        !hovered.row.isConnected ||
        !onStage ||
        !onScreen(x1, y1) ||
        !onScreen(x2, y2)
      ) {
        box.style.visibility = "hidden";
        return;
      }
      line.current?.setAttribute("x1", round(x1));
      line.current?.setAttribute("y1", round(y1));
      line.current?.setAttribute("x2", round(x2));
      line.current?.setAttribute("y2", round(y2));
      from.current?.setAttribute("cx", round(x1));
      from.current?.setAttribute("cy", round(y1));
      to.current?.setAttribute("cx", round(x2));
      to.current?.setAttribute("cy", round(y2));
      box.style.visibility = "visible";
    };
    // The row moves without a map frame when the rail or page scrolls, or the window resizes.
    const redraw = () => {
      if (last) draw(last);
    };
    document.addEventListener("scroll", redraw, { capture: true, passive: true });
    window.addEventListener("resize", redraw);
    const off = stageMap.onFrame(draw);
    return () => {
      off();
      document.removeEventListener("scroll", redraw, { capture: true });
      window.removeEventListener("resize", redraw);
    };
  }, [stageMap, hovered, origin]);

  if (!hovered) return null;
  return createPortal(
    <svg
      ref={svg}
      data-leader={hovered.key}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        visibility: "hidden",
        overflow: "visible",
        // Over the rail sheet (7, 8), under the rail's own tooltips (10) and drawers.
        zIndex: 9,
      }}
    >
      <line
        ref={line}
        stroke="var(--limit)"
        strokeWidth="1"
        pathLength={1}
        strokeDasharray="1"
        strokeDashoffset="0"
        shapeRendering="geometricPrecision"
      />
      <circle ref={from} r={DOT_R} fill="var(--limit)" />
      <circle ref={to} r={DOT_R} fill="var(--limit)" />
    </svg>,
    document.body,
  );
}

interface Props {
  stageMap: StageMap;
  evaluation: OkEvaluation;
  design: Design | null;
  /** High-rise is allowed, but the selected design follows the low-rise rules (viewFor). */
  lowRiseByChoice: boolean;
  roadName: string;
  roadWidthM: number;
  mode: ViewMode;
  onMode: (mode: ViewMode) => void;
  /** How 3D shows the neighbours; Plan always shows flat footprints, so no control there. */
  neighbours: NeighboursMode;
  onNeighbours: (mode: NeighboursMode) => void;
  /** The site-data status chip (SiteChip), stacked above the design note. */
  chip?: ReactNode;
  /** Map / Satellite (PK-65), under the view controls; absent without an Esri key. */
  baseToggle?: ReactNode;
  /** Google Maps / Street View link-outs (PK-65), under the controls. */
  links?: ReactNode;
  /** The "Street level" button (PK-66), after recentre on the first row. */
  streetLevel?: ReactNode;
  /** "Replay build" (PK-67): plays the cinematic build again. */
  onReplay?: () => void;
  /** PK-104: the hovered geometric cut row, for the face highlight and leader line. */
  hoveredCut?: HoveredCut | null;
}

export function StageOverlays({
  stageMap,
  evaluation,
  design,
  lowRiseByChoice,
  roadName,
  roadWidthM,
  mode,
  onMode,
  neighbours,
  onNeighbours,
  chip,
  baseToggle,
  links,
  streetLevel,
  onReplay,
  hoveredCut = null,
}: Props) {
  const list = useMemo(
    () => anchors(evaluation, roadName, roadWidthM, design),
    [evaluation, roadName, roadWidthM, design],
  );
  const chips = useRef(new Map<string, HTMLElement>());
  const labels = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLDivElement>(null);
  const north = useRef<HTMLDivElement>(null);
  const [bearing, setBearing] = useState(0);

  useEffect(
    () =>
      stageMap.onFrame((project) => {
        const area = labels.current;
        if (!area) return;
        // Read every size first, then write: one layout pass per frame. Keep-outs are measured
        // against the label area (the stage), since the controls sit inside the top row.
        const origin = area.getBoundingClientRect();
        const keepOut: Rect[] = [controls.current, north.current, status.current].flatMap((el) => {
          if (!el) return [];
          const r = el.getBoundingClientRect();
          return [{ x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height }];
        });
        const requests: ChipRequest[] = [];
        for (const { id, at } of list) {
          const el = chips.current.get(id);
          if (!el) continue;
          requests.push({
            id,
            kind: id === "road" ? "label" : "callout",
            anchor: project(at),
            w: el.offsetWidth,
            h: el.offsetHeight,
          });
        }
        const placed = layoutChips(
          requests,
          { w: area.clientWidth, h: area.clientHeight },
          keepOut,
        );
        for (const [id, p] of placed) {
          const el = chips.current.get(id);
          if (!el) continue;
          el.style.visibility = p ? "visible" : "hidden";
          if (!p) continue;
          el.style.transform = `translate(${String(p.x)}px, ${String(p.y)}px)`;
          el.toggleAttribute("data-flipped", p.flipped);
        }
      }),
    [stageMap, list],
  );
  useEffect(() => stageMap.onRotate(setBearing), [stageMap]);
  // #14 Label-maker tags: a callout whose text changes "prints" out again, left to right.
  const printed = useRef(new Map<string, string>());
  useEffect(() => {
    for (const { id, text } of list) {
      const el = chips.current.get(id);
      const before = printed.current.get(id);
      printed.current.set(id, text);
      if (!el || before === text) continue;
      printLabel(el);
    }
  }, [list]);

  return (
    <>
      <Leader stageMap={stageMap} hovered={hoveredCut} origin={labels} />
      <div className={styles["labels"]} ref={labels}>
        {list.map(({ id, text }) => (
          <span
            key={id}
            data-callout={id}
            className={id === "road" ? styles["roadLabel"] : styles["callout"]}
            ref={(el) => {
              if (el) chips.current.set(id, el);
              else chips.current.delete(id);
            }}
          >
            {text}
          </span>
        ))}
      </div>

      <div className={styles["topBar"]}>
        <div className={styles["topLeft"]} ref={status}>
          {chip}
          {design && !design.feasible ? (
            <p className={styles["designNote"]} data-tone="fail" role="status">
              <strong>This design fails.</strong> {design.failReason}
            </p>
          ) : lowRiseByChoice ? (
            <p className={styles["designNote"]} role="status">
              This design follows the low-rise rules: under 23 m fits more floor area on this plot.
              The rules table shows those rules.
            </p>
          ) : null}
        </div>

        <div className={styles["controls"]} ref={controls}>
          <div className={styles["controlRow"]}>
            <Segmented
              label="View"
              value={mode}
              options={[
                { value: "plan", label: "Plan" },
                { value: "3d", label: "3D" },
              ]}
              onChange={onMode}
            />
            <Tooltip text="Recentre on the plot">
              <button
                type="button"
                className={styles["iconButton"]}
                aria-label="Recentre on the plot"
                onClick={() => {
                  stageMap.recentre();
                }}
              >
                <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                  <circle
                    cx="10"
                    cy="10"
                    r="5.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <circle cx="10" cy="10" r="1.6" fill="var(--limit)" />
                  <path
                    d="M10 1.5v4M10 14.5v4M1.5 10h4M14.5 10h4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
              </button>
            </Tooltip>
            {onReplay && (
              <Tooltip text="Replay build">
                <button
                  type="button"
                  className={styles["iconButton"]}
                  aria-label="Replay build"
                  onClick={onReplay}
                >
                  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                    {/* Three floors stacked, the top one landing. */}
                    <rect
                      x="4"
                      y="13"
                      width="12"
                      height="4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <rect
                      x="4"
                      y="8"
                      width="12"
                      height="4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <rect x="5" y="2" width="10" height="3.5" fill="var(--limit)" />
                  </svg>
                </button>
              </Tooltip>
            )}
            {streetLevel}
          </div>
          {mode === "3d" && (
            <div className={styles["neighbours"]}>
              <span aria-hidden="true">Neighbours</span>
              <Segmented
                label="Neighbours"
                value={neighbours}
                options={[
                  { value: "solid", label: "Solid" },
                  { value: "ghost", label: "Ghost" },
                  { value: "off", label: "Off" },
                ]}
                onChange={onNeighbours}
              />
            </div>
          )}
          {baseToggle}
          {links}
          {/* Last in the column, so it moves down as rows above it come and go. */}
          <div className={styles["north"]} ref={north} role="img" aria-label="North arrow">
            <svg
              viewBox="0 0 24 24"
              width="24"
              height="24"
              style={{ transform: `rotate(${String(-bearing)}deg)` }}
            >
              <circle cx="12" cy="12" r="11" fill="none" stroke="var(--line)" strokeWidth="1" />
              <path
                d="M12 0.5v2.5M12 21v2.5M0.5 12h2.5M21 12h2.5"
                stroke="var(--line-strong)"
                strokeWidth="1"
              />
              <path d="M12 3 L16 19 L12 15.5 L8 19 Z" fill="currentColor" />
              <path d="M12 3 L12 15.5 L8 19 Z" fill="var(--limit)" />
            </svg>
            <span>N</span>
          </div>
        </div>
      </div>
    </>
  );
}
