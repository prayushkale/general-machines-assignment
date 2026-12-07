// Plot card (DESIGN §7.2, §8 Plot card row). Place search, draw / edit corners, area, zone
// (detected, with an override), road edge and width, station, building type. With a Claude key,
// "Describe it in words" (PK-71) sits at the top and fills the settings. PK-100: it floats on the
// stage inside PlotPanel (the rail without 3D or on phones), and while drawing it is only the
// drawing toolbar: Confirm, the Undo / Redo pair and Cancel.
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import type { Place } from "../data/photon.ts";
import { hasRules } from "../data/siteQueries.ts";
import {
  BUILDING_TYPE_LABELS,
  MAX_CORNERS,
  RECOMMENDABLE,
  RULESETS,
  issue,
  plotArea,
  validatePlot,
  type BuildingType,
} from "../domain/index.ts";
import { EXAMPLE_LABEL, EXAMPLE_PRESET_ID } from "../state/presets.ts";
import {
  ROAD_MAX_M,
  ROAD_MIN_M,
  drawingIssues,
  resolvedZoneOf,
  type AppStore,
  type ZoneDetection,
} from "../state/store.ts";
import { HoldButton, rollIn } from "./craft/primitives.tsx";
import type { Describe } from "./describeApi.ts";
import { DescribeField, type FilledField } from "./DescribeField.tsx";
import { fmtNumber } from "./format.ts";
import { FindLotButton } from "./LotFinder.tsx";
import type { LotFinder } from "./lotFinder.ts";
import { PlaceSearch } from "./PlaceSearch.tsx";
import styles from "./Rail.module.css";
import { stationProvenance, type StationRead } from "./stationProvenance.ts";

const BUILDING_TYPES: readonly BuildingType[] = [...RECOMMENDABLE, "recommend"];
/** How long a field filled from the description stays highlighted (= the CSS animation). */
const FLASH_MS = 1200;

function zoneWhatIfNotice(
  zone: ZoneDetection,
  resolved: { code: string; outside: boolean },
): string {
  if (resolved.outside) {
    return `This plot is outside the Bangkok plan area; showing ${resolved.code} rules as a what-if.`;
  }
  if (zone.status === "known" && hasRules(zone.code)) {
    return `This plot is in ${zone.code}; showing ${resolved.code} rules as a what-if.`;
  }
  return `This zone's rules aren't loaded; showing ${resolved.code} rules as a what-if.`;
}

const LARGE_PLOT = "Very large plot (over 10 ha): designs may use only part of the plot.";
const ONE_ROAD = "One road only; corner and two-road rules are not applied.";

function zoneSource(zone: ZoneDetection): string {
  switch (zone.status) {
    case "known":
      return "From the BMA zone map (Comprehensive Plan 2556).";
    case "reading":
      return "Reading zone…";
    case "outside":
      return "No zone on the BMA map here.";
    case "unavailable":
      return "The zone map could not load; set the zone below.";
  }
}

export function PlotCard({
  store,
  search,
  finder,
  describe,
  headerAction,
  intro,
  station = null,
}: {
  store: AppStore;
  search: (query: string, signal: AbortSignal) => Promise<Place[]>;
  /** Beside the title: PlotPanel's collapse button (PK-100). */
  headerAction?: ReactNode;
  /** Under the title, before the fields: the first-use steps (PK-100 moved them off the rail). */
  intro?: ReactNode;
  /** "Find an empty lot" (PK-64); absent in tests that do not need it. */
  finder?: LotFinder | undefined;
  /** "Describe it in words" (PK-71); absent (field hidden) when the Worker has no Claude key. */
  describe?: Describe | undefined;
  /** How the station check went for this plot (usePlotAnswers); labels the station answer. */
  station?: StationRead | undefined;
}) {
  const presetId = useStore(store, (s) => s.presetId);
  const scenario = useStore(store, (s) => s.scenario);
  const draw = useStore(store, (s) => s.draw);
  const zone = useStore(store, (s) => s.zone);
  const roadName = useStore(store, (s) => s.roadName);
  const roadNote = useStore(store, (s) => s.roadNote);
  const evaluation = useStore(store, (s) => s.evaluation);
  const comparing = useStore(store, (s) => s.comparing);
  const canUndo = useStore(store, (s) => s.canUndo);
  const canRedo = useStore(store, (s) => s.canRedo);
  const recommendation = useStore(store, (s) => s.lastValid?.recommendation ?? null);
  const stale = evaluation?.status === "invalid";
  const lastPlot = useStore(store, (s) => s.lastValid?.plot ?? null);
  const lastNotices = useStore(store, (s) => s.lastValid?.notices ?? null);
  const stationByUser = useStore(store, (s) => s.stationByUser);
  const st = store.getState();
  const roadLabelId = useId();
  const hintId = useId();
  const zoneNoticeId = useId();
  const instructions = useRef<HTMLParagraphElement>(null);
  const drawButton = useRef<HTMLButtonElement>(null);
  /** The width as typed, while the field has focus; null shows the stored width. */
  const [widthDraft, setWidthDraft] = useState<string | null>(null);
  const widthInput = useRef<HTMLInputElement>(null);
  /** The fields "Describe it in words" just changed, highlighted for FLASH_MS. `round` alternates
   * a/b so a field filled twice in a row replays its animation (as the Cut List does). */
  const [flashed, setFlashed] = useState<{ fields: readonly FilledField[]; round: number }>({
    fields: [],
    round: 0,
  });
  useEffect(() => {
    if (flashed.fields.length === 0) return;
    const t = setTimeout(() => {
      setFlashed((f) => ({ ...f, fields: [] }));
    }, FLASH_MS);
    return () => {
      clearTimeout(t);
    };
  }, [flashed]);
  const onFilled = useCallback((fields: readonly FilledField[]) => {
    setFlashed((f) => ({ fields, round: f.round + 1 }));
  }, []);
  const flash = (f: FilledField) =>
    flashed.fields.includes(f) ? (flashed.round % 2 === 0 ? "b" : "a") : undefined;
  const road = scenario.roadWidthM;
  const drawn = presetId === null;
  const corners = scenario.plot.length;
  // The area is the shape's alone, so it shows as soon as the shape is good, before the road
  // width (Stage 8 defect D1); a broken shape keeps the last good area, marked out of date.
  const area =
    corners > 0 && validatePlot(scenario.plot).length === 0
      ? plotArea(scenario.plot)
      : lastPlot && { m2: lastPlot.areaM2, ...lastPlot.areaRaiNganWah };
  const drawing = draw.mode === "drawing";
  const resolved = resolvedZoneOf(zone, scenario.zoneOverride);
  const activeZone = RULESETS[resolved.code];
  // While the zone is read, results wait (ZONE_READING), so there is nothing to label yet.
  const zoneHeld = zone.status === "reading" && scenario.zoneOverride === null;
  const showZoneNotice = resolved.whatIf && !zoneHeld;
  const drawHints = drawing
    ? [
        ...drawingIssues(draw.corners),
        ...(draw.corners.length >= MAX_CORNERS ? [issue("PLOT_TOO_MANY_CORNERS")] : []),
      ]
    : [];
  const canConfirm = drawing && drawingIssues(draw.corners).length === 0;

  // Start, Confirm and Cancel remove the button that was pressed; keep keyboard focus in the
  // card instead of dropping it to the page (Stage 9 D1). Only when focus was actually lost.
  const wasDrawing = useRef(drawing);
  useEffect(() => {
    if (wasDrawing.current === drawing) return;
    wasDrawing.current = drawing;
    const active = document.activeElement;
    if (active !== null && active !== document.body) return;
    (drawing ? instructions.current : drawButton.current)?.focus();
  }, [drawing]);

  // The example buttons (here and on the empty stage card) go away once it loads: keep keyboard
  // focus in the card, again only when it was lost (PK-57 Stage 9).
  const hadPreset = useRef(presetId !== null);
  useEffect(() => {
    const has = presetId !== null;
    if (hadPreset.current === has) return;
    hadPreset.current = has;
    const active = document.activeElement;
    if (!has || (active !== null && active !== document.body)) return;
    // No scroll: below 768 px the rail sits under the stage, and the example is meant to be seen.
    drawButton.current?.focus({ preventScroll: true });
  }, [presetId]);

  const shapeIssues =
    evaluation?.status === "invalid"
      ? evaluation.issues.filter((i) => i.code.startsWith("PLOT_"))
      : [];

  const history = (
    <div role="group" aria-label="Plot shape history" className={styles["history"]}>
      <button
        type="button"
        className={styles["secondaryButton"]}
        disabled={!canUndo}
        aria-keyshortcuts="Meta+Z Control+Z"
        title="Undo (⌘Z / Ctrl+Z)"
        onClick={st.undo}
      >
        Undo
      </button>
      <button
        type="button"
        className={styles["secondaryButton"]}
        disabled={!canRedo}
        aria-keyshortcuts="Meta+Shift+Z Control+Shift+Z Control+Y"
        title="Redo (⇧⌘Z / Ctrl+Y)"
        onClick={st.redo}
      >
        Redo
      </button>
    </div>
  );

  // Always mounted so screen readers hear each change; an alert re-mounting on every drag step
  // would flicker (Stage 9 nit).
  const shapeStatus = (
    <div
      role="status"
      aria-label="Plot shape"
      className={shapeIssues.length > 0 ? styles["fieldError"] : undefined}
    >
      {shapeIssues.map((i) => (
        <p key={i.code}>{i.message}</p>
      ))}
    </div>
  );

  // PK-100 AC3: while corners are placed the card is the drawing toolbar and nothing else. Keyed,
  // so React never carries focus from "Draw a plot" onto a disabled "Confirm plot".
  if (drawing) {
    const n = draw.corners.length;
    return (
      <section
        key="drawing"
        className={`${styles["card"] ?? ""} ${styles["plotCard"] ?? ""}`}
        aria-label="Plot"
        data-drawing=""
      >
        <div className={styles["cardHead"]} data-card-head="">
          <h2 className={styles["cardTitle"]}>Draw your plot</h2>
        </div>
        <p className={styles["drawHelp"]} ref={instructions} tabIndex={-1} data-focus-home="">
          Click the map at each corner of the plot (or focus the map, pan with arrow keys, and press
          Enter).
        </p>
        <p className={styles["drawStatus"]} aria-live="polite">
          <span className={styles["cornerCount"]}>
            {n === 0 ? "No corners yet" : n === 1 ? "1 corner" : `${String(n)} corners`}
          </span>
          {/* PK-59: three corners make a parallelogram; there is no triangle option. */}
          {n === 3 && canConfirm && (
            <span className={styles["drawNote"]}>
              The dashed 4th corner completes a parallelogram; Confirm, or click a 4th corner.
            </span>
          )}
          <span id={hintId}>
            {drawHints.map((h) => (
              <span key={h.code} className={styles["hint"]}>
                {h.message}
              </span>
            ))}
          </span>
        </p>
        {shapeStatus}
        <div role="group" aria-label="Drawing" className={styles["drawToolbar"]}>
          {history}
          <div className={styles["drawCommit"]}>
            <button type="button" className={styles["quietButton"]} onClick={st.cancelDrawing}>
              Cancel
            </button>
            <button
              type="button"
              className={styles["primaryButton"]}
              disabled={!canConfirm}
              aria-describedby={drawHints.length > 0 ? hintId : undefined}
              onClick={st.confirmDrawing}
            >
              Confirm plot
            </button>
          </div>
        </div>
      </section>
    );
  }

  const provenance = stationProvenance({
    presetId,
    stationByUser,
    station,
    zone,
    corners,
  });

  return (
    // PK-113: plotCard scopes the card's spacing rhythm; other users of Rail styles keep theirs.
    <section
      key="idle"
      className={`${styles["card"] ?? ""} ${styles["plotCard"] ?? ""}`}
      aria-label="Plot"
    >
      <div className={styles["cardHead"]} data-card-head="">
        <h2 className={styles["cardTitle"]}>Plot</h2>
        {headerAction}
      </div>

      {intro}

      {describe && <DescribeField store={store} describe={describe} onFilled={onFilled} />}

      <PlaceSearch
        search={search}
        onPick={(place) => {
          st.goTo(place.lngLat);
        }}
      />

      <div className={styles["field"]}>
        {/* DESIGN §6 < 768 px; hidden wider by CSS (Stage 8 defect D5). */}
        <p className={styles["mobileNote"]}>Best on a laptop: drawing a plot needs a mouse</p>
        {draw.mode === "editing" && (
          <p className={styles["sub"]}>
            Drag the corner pegs to adjust; click an edge to make it the road edge.
          </p>
        )}
        <div className={`${styles["actions"] ?? ""} ${styles["plotActions"] ?? ""}`}>
          <button
            type="button"
            ref={drawButton}
            // Where App puts keyboard focus when this card replaces the "No plot yet" card.
            data-focus-home=""
            className={`${styles["secondaryButton"] ?? ""} ${styles["tape"] ?? ""}`}
            onClick={st.startDrawing}
          >
            {draw.mode === "editing" ? "Draw a new plot" : "Draw a plot"}
          </button>
          {corners > 0 ? (
            <HoldButton className={styles["secondaryButton"]} onConfirm={st.clearPlot}>
              Clear plot
            </HoldButton>
          ) : (
            // Also here, not only on the stage: it works without the 3D view (PK-57).
            <button
              type="button"
              className={styles["secondaryButton"]}
              onClick={() => {
                st.setPreset(EXAMPLE_PRESET_ID);
              }}
            >
              {EXAMPLE_LABEL}
            </button>
          )}
          {finder && (
            <FindLotButton store={store} finder={finder} className={styles["secondaryButton"]} />
          )}
        </div>
      </div>

      {/* PK-60: undo / redo of the plot shape (also ⌘Z / Ctrl+Z, ⇧⌘Z / Ctrl+Y). Settings are
          not part of it. Shown once there is a shape to work on. */}
      {(corners > 0 || canUndo || canRedo) && <div className={styles["field"]}>{history}</div>}

      {shapeStatus}

      {corners > 0 && (
        <>
          <dl className={styles["facts"]}>
            <div>
              <dt>Area</dt>
              <dd>
                <span className={styles["value"]}>
                  {area ? `${fmtNumber(Math.round(area.m2))} m²` : "–"}
                </span>
                {area && (
                  <span className={styles["sub"]}>
                    {area.rai} rai {area.ngan} ngan {area.wah} wah
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>Zone</dt>
              <dd>
                <span className={styles["chip"]}>
                  {drawn
                    ? zone.status === "known"
                      ? zone.code
                      : "–"
                    : `${activeZone.code} ${activeZone.name.split(" ")[0] ?? ""}`}
                </span>
                <span className={styles["sub"]}>
                  {drawn
                    ? zoneSource(zone)
                    : resolved.whatIf
                      ? "Overridden by you."
                      : "Set by the example."}
                </span>
              </dd>
            </div>
          </dl>

          <label className={styles["field"]}>
            <span className={styles["fieldLabel"]}>Zone rules</span>
            <select
              className={styles["select"]}
              value={
                drawn ? (scenario.zoneOverride ?? "") : (scenario.zoneOverride ?? resolved.code)
              }
              aria-describedby={showZoneNotice ? zoneNoticeId : undefined}
              onChange={(e) => {
                rollIn(e.currentTarget);
                const code = e.target.value;
                if (code === "") st.setZoneOverride(null);
                else if (hasRules(code)) st.setZoneOverride(code);
              }}
            >
              {drawn && <option value="">Detected zone</option>}
              {Object.keys(RULESETS).map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <div
            id={zoneNoticeId}
            role="status"
            aria-label="Zone notice"
            className={showZoneNotice ? styles["notice"] : undefined}
          >
            {showZoneNotice && <p>{zoneWhatIfNotice(zone, resolved)}</p>}
          </div>
          {lastNotices?.includes("LARGE_PLOT_PARTIAL") && (
            <p className={styles["notice"]}>{LARGE_PLOT}</p>
          )}

          <div
            className={`${styles["field"] ?? ""} ${styles["groupStart"] ?? ""}`}
            data-flash={flash("roadWidthM")}
          >
            <span className={styles["fieldLabel"]} id={roadLabelId}>
              {roadName ? `Road: ${roadName}` : "Road"}
            </span>
            {drawn && (
              <div className={styles["stepper"]} role="group" aria-label="Road edge">
                <button
                  type="button"
                  className={styles["stepButton"]}
                  aria-label="Previous edge"
                  onClick={() => {
                    st.setFrontageEdge((scenario.frontageEdge - 1 + corners) % corners);
                  }}
                >
                  ‹
                </button>
                <output className={styles["stepValue"]} aria-live="polite">
                  {`Edge ${String(scenario.frontageEdge + 1)} of ${String(corners)}`}
                </output>
                <button
                  type="button"
                  className={styles["stepButton"]}
                  aria-label="Next edge"
                  onClick={() => {
                    st.setFrontageEdge((scenario.frontageEdge + 1) % corners);
                  }}
                >
                  ›
                </button>
              </div>
            )}
            <div className={styles["stepper"]} role="group" aria-labelledby={roadLabelId}>
              <button
                type="button"
                className={styles["stepButton"]}
                aria-label="Narrower road"
                disabled={road !== null && road <= ROAD_MIN_M}
                onClick={() => {
                  st.setRoadWidth((road ?? 2) - 1);
                  rollIn(widthInput.current, -1);
                }}
              >
                −
              </button>
              <input
                type="number"
                ref={widthInput}
                inputMode="numeric"
                min={ROAD_MIN_M}
                max={ROAD_MAX_M}
                step={1}
                aria-label="Road width (m)"
                placeholder="Required"
                aria-invalid={road === null}
                className={`${styles["stepValue"] ?? ""} ${styles["widthInput"] ?? ""} ${road === null ? (styles["required"] ?? "") : ""}`}
                value={widthDraft ?? (road === null ? "" : String(road))}
                onChange={(e) => {
                  const text = e.target.value;
                  setWidthDraft(text);
                  if (text.trim() === "") st.setRoadWidth(null);
                  else if (Number(text) > 0) st.setRoadWidth(Number(text));
                }}
                onBlur={() => {
                  setWidthDraft(null);
                }}
              />
              <span className={styles["unit"]} aria-hidden="true">
                m
              </span>
              <button
                type="button"
                className={styles["stepButton"]}
                aria-label="Wider road"
                disabled={road !== null && road >= ROAD_MAX_M}
                onClick={() => {
                  st.setRoadWidth((road ?? 0) + 1);
                  rollIn(widthInput.current, 1);
                }}
              >
                +
              </button>
            </div>
            {/* #11 Drafting-ruler slider: the same width, set by dragging a ruler. */}
            <input
              type="range"
              className={styles["ruler"]}
              aria-label="Road width ruler"
              min={ROAD_MIN_M}
              max={40}
              step={1}
              value={road ?? ROAD_MIN_M}
              style={
                {
                  "--fill": `${String((((road ?? ROAD_MIN_M) - ROAD_MIN_M) / (40 - ROAD_MIN_M)) * 100)}%`,
                } as React.CSSProperties
              }
              onChange={(e) => {
                st.setRoadWidth(Number(e.target.value));
              }}
            />
            <p className={styles["sub"]}>{roadNote}</p>
            <p className={styles["sub"]}>{ONE_ROAD}</p>
            {scenario.roadWidthSource === "estimate" && road !== null && (
              <button
                type="button"
                className={styles["primaryButton"]}
                onClick={st.confirmRoadWidth}
              >
                {`Use ${String(road)} m`}
              </button>
            )}
          </div>
        </>
      )}

      <fieldset
        className={`${styles["fieldset"] ?? ""} ${styles["sizePicker"] ?? ""} ${styles["groupStart"] ?? ""}`}
        data-flash={flash("nearStation")}
      >
        <legend className={styles["fieldLabel"]}>Rail station within 500 m</legend>
        {[true, false].map((near) => (
          <label key={String(near)} className={styles["radio"]}>
            <input
              type="radio"
              name="near-station"
              checked={scenario.nearStation === near}
              onChange={() => {
                st.setNearStation(near);
              }}
            />
            {near ? "Yes" : "No"}
          </label>
        ))}
        {/* PK-100 AC4: where this answer came from, always shown. */}
        <p className={styles["provenance"]} data-kind={provenance.kind}>
          {provenance.text}
        </p>
      </fieldset>

      <fieldset
        className={`${styles["fieldset"] ?? ""} ${styles["sizePicker"] ?? ""}`}
        data-flash={flash("buildingType")}
      >
        <legend className={styles["fieldLabel"]}>Building type</legend>
        {BUILDING_TYPES.map((t) => (
          <label key={t} className={styles["radio"]}>
            <input
              type="radio"
              name="building-type"
              checked={scenario.buildingType === t}
              onChange={() => {
                st.setBuildingType(t);
              }}
            />
            {BUILDING_TYPE_LABELS[t]}
          </label>
        ))}
      </fieldset>
      {scenario.buildingType === "recommend" && (comparing || recommendation) && (
        // DESIGN §7.2: one line, the pick and why, no money (FR-037).
        // While the input is invalid the pick is the last valid one: mark it like the Cut List.
        <p
          className={[styles["recommendLine"], stale ? styles["recommendStale"] : ""]
            .join(" ")
            .trim()}
          role="status"
          aria-label="Recommendation"
        >
          {comparing
            ? "Comparing building types…"
            : `${stale ? "Out of date: " : ""}${recommendation?.reason ?? ""}`}
        </p>
      )}
    </section>
  );
}
