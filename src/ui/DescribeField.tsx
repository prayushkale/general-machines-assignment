// "Describe it in words" (PK-71): one line of text at the top of the Plot card. Claude (via the
// Worker) reads which settings it names; they are set through the store's own setters, the
// changed fields flash, and one Reset puts back what was there before the first fill. Only
// settings: the plot's shape, road edge and zone are never touched.
import { useEffect, useId, useRef, useState } from "react";
import { BUILDING_TYPE_LABELS, type BuildingType } from "../domain/index.ts";
import type { AppStore } from "../state/store.ts";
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
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** The settings before the first fill; null when there is nothing to reset. */
  const [before, setBefore] = useState<Settings | null>(null);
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
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setMessage("Reading…");
    const result = await describe(line, controller.signal);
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
    if (before === null) setBefore(was);
    setMessage(summary(current(store), changed));
    onFilled(changed);
  };

  const reset = () => {
    if (before === null) return;
    onFilled(apply(store, before));
    setBefore(null);
    setMessage("Settings put back.");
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
        className={styles["select"]}
        type="text"
        maxLength={300}
        autoComplete="off"
        placeholder="hotel on a 12 m soi near BTS…"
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
        {before !== null && (
          <button type="button" className={styles["secondaryButton"]} onClick={reset}>
            Reset
          </button>
        )}
      </div>
      <p className={styles["sub"]} role="status" aria-label="Describe result">
        {message ?? "Claude reads the building type, road width and station; the plot stays put."}
      </p>
    </form>
  );
}
