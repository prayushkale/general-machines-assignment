// "Describe it in words" (PK-71): one line of text at the top of the Plot card. Claude (via the
// Worker) reads which settings it names; they are set through the store's own setters, the
// changed fields flash, and one Reset puts back what was there before the first fill (only the
// fields a fill set and the user has not changed since). Only settings: the plot's shape, road
// edge and zone are never touched.
import { useEffect, useId, useRef, useState } from "react";
import { BUILDING_TYPE_LABELS, type BuildingType } from "../domain/index.ts";
import type { AppStore } from "../state/store.ts";
import { MAX_DESCRIBE_CHARS } from "../../worker/describeSchema.ts";
import type { Describe } from "./describeApi.ts";
import styles from "./Rail.module.css";

export type FilledField = "buildingType" | "roadWidthM" | "nearStation";

interface Settings {
  buildingType: BuildingType;
  roadWidthM: number | null;
  nearStation: boolean;
}

const NOTHING =
  "Nothing to set from that. Try naming the building type, the road width or a nearby station.";
const ALREADY = "Those settings are already set.";

function current(store: AppStore): Settings {
  const { buildingType, roadWidthM, nearStation } = store.getState().scenario;
  return { buildingType, roadWidthM, nearStation };
}

/** Set each field of `target` that differs from now; returns the fields that changed. */
function apply(store: AppStore, target: Partial<Settings>): FilledField[] {
  const now = current(store);
  const st = store.getState();
  const changed: FilledField[] = [];
  if (target.buildingType !== undefined && target.buildingType !== now.buildingType) {
    st.setBuildingType(target.buildingType);
    changed.push("buildingType");
  }
  if (target.roadWidthM !== undefined && target.roadWidthM !== now.roadWidthM) {
    st.setRoadWidth(target.roadWidthM);
    changed.push("roadWidthM");
  }
  if (target.nearStation !== undefined && target.nearStation !== now.nearStation) {
    st.setNearStation(target.nearStation);
    changed.push("nearStation");
  }
  return changed;
}

/** Per field a fill changed: its value before the first fill, and the value the last fill set. */
type Undo = { [K in FilledField]?: { was: Settings[K]; set: Settings[K] } };

/** The fields to put back: those whose value is still what a fill set (a later edit by hand
 * wins over Reset). */
function restoreTarget(undo: Undo, now: Settings): Partial<Settings> {
  const target: Partial<Settings> = {};
  if (undo.buildingType && now.buildingType === undo.buildingType.set)
    target.buildingType = undo.buildingType.was;
  if (undo.roadWidthM && now.roadWidthM === undo.roadWidthM.set)
    target.roadWidthM = undo.roadWidthM.was;
  if (undo.nearStation && now.nearStation === undo.nearStation.set)
    target.nearStation = undo.nearStation.was;
  return target;
}

function summary(s: Settings, fields: readonly FilledField[]): string {
  const parts = fields.map((f) => {
    switch (f) {
      case "buildingType":
        return BUILDING_TYPE_LABELS[s.buildingType];
      case "roadWidthM":
        return s.roadWidthM === null ? "road width cleared" : `${String(s.roadWidthM)} m road`;
      case "nearStation":
        return s.nearStation ? "rail station nearby" : "no rail station nearby";
    }
  });
  return `Set: ${parts.join(" · ")}.`;
}

export function DescribeField({
  store,
  describe,
  onFilled,
}: {
  store: AppStore;
  describe: Describe;
  /** The fields this fill (or Reset) changed, so the card can flash them. */
  onFilled: (fields: readonly FilledField[]) => void;
}) {
  const inputId = useId();
  const statusId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** What Reset puts back; empty when there is nothing to reset. */
  const [undo, setUndo] = useState<Undo>({});
  const pending = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      pending.current?.abort();
    },
    [],
  );

  const fill = async () => {
    const line = text.trim();
    if (line === "" || busy) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setMessage("Reading…");
    const result = await describe(line, controller.signal);
    // Reset (or unmount) while Claude was reading: drop the late reply.
    if (controller.signal.aborted) return;
    pending.current = null;
    setBusy(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    const target: Partial<Settings> = {};
    const { buildingType, roadWidthM, nearStation } = result.settings;
    if (buildingType !== null) target.buildingType = buildingType;
    if (roadWidthM !== null) target.roadWidthM = roadWidthM;
    if (nearStation !== null) target.nearStation = nearStation;
    if (Object.keys(target).length === 0) {
      setMessage(NOTHING);
      return;
    }
    const was = current(store);
    const changed = apply(store, target);
    if (changed.length === 0) {
      setMessage(ALREADY);
      return;
    }
    const now = current(store);
    setUndo((u) => {
      const next: Undo = { ...u };
      // The first fill's "was" is kept: Reset goes back to before the first fill.
      if (changed.includes("buildingType"))
        next.buildingType = { was: u.buildingType?.was ?? was.buildingType, set: now.buildingType };
      if (changed.includes("roadWidthM"))
        next.roadWidthM = {
          was: u.roadWidthM ? u.roadWidthM.was : was.roadWidthM,
          set: now.roadWidthM,
        };
      if (changed.includes("nearStation"))
        next.nearStation = { was: u.nearStation?.was ?? was.nearStation, set: now.nearStation };
      return next;
    });
    setMessage(summary(now, changed));
    onFilled(changed);
  };

  const canReset = Object.keys(undo).length > 0;
  const reset = () => {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    onFilled(apply(store, restoreTarget(undo, current(store))));
    setUndo({});
    setMessage("Settings put back.");
    // The Reset button goes away: keep keyboard focus in the field rather than the page.
    input.current?.focus();
  };

  return (
    <form
      className={styles["field"]}
      onSubmit={(e) => {
        e.preventDefault();
        void fill();
      }}
    >
      <label className={styles["fieldLabel"]} htmlFor={inputId}>
        Describe it in words
      </label>
      <input
        id={inputId}
        ref={input}
        className={styles["select"]}
        type="text"
        maxLength={MAX_DESCRIBE_CHARS}
        autoComplete="off"
        placeholder="hotel on a 12 m soi near BTS…"
        aria-describedby={statusId}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
        }}
      />
      <div className={styles["actions"]}>
        <button
          type="submit"
          className={styles["secondaryButton"]}
          disabled={busy}
          aria-busy={busy}
        >
          Fill settings
        </button>
        {canReset && (
          <button type="button" className={styles["secondaryButton"]} onClick={reset}>
            Reset
          </button>
        )}
      </div>
      <p id={statusId} className={styles["sub"]} role="status" aria-label="Describe result">
        {message ?? "Claude reads the building type, road width and station; the plot stays put."}
      </p>
    </form>
  );
}
