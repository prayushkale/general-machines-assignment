// Rail: Plot card (DESIGN §7.2). Preset, area, zone, road stepper, station, building type.
import { useStore } from "zustand";
import type { BuildingType } from "../domain/index.ts";
import { PRESETS } from "../state/presets.ts";
import type { AppStore } from "../state/store.ts";
import { fmtNumber } from "./format.ts";
import styles from "./Rail.module.css";

const BUILDING_TYPES: readonly { id: BuildingType; label: string }[] = [
  { id: "office-retail", label: "Office over retail" },
  { id: "condo", label: "Residential condominium" },
  { id: "hotel-retail", label: "Hotel with retail below" },
  { id: "retail-leisure", label: "Retail and leisure" },
  { id: "mixed", label: "Mixed use" },
  { id: "recommend", label: "Recommend one" },
];

export function PlotCard({ store }: { store: AppStore }) {
  const presetId = useStore(store, (s) => s.presetId);
  const scenario = useStore(store, (s) => s.scenario);
  const plot = useStore(store, (s) => s.lastValid?.plot ?? null);
  const zone = useStore(store, (s) => s.lastValid?.zone ?? null);
  const { setPreset, setRoadWidth, setNearStation, setBuildingType } = store.getState();
  const preset = PRESETS.find((p) => p.id === presetId);
  const road = scenario.roadWidthM;

  return (
    <section className={styles["card"]} aria-label="Plot">
      <h2 className={styles["cardTitle"]}>Plot</h2>

      <label className={styles["field"]}>
        <span className={styles["fieldLabel"]}>Preset</span>
        <select
          className={styles["select"]}
          value={presetId}
          onChange={(e) => {
            setPreset(e.target.value);
          }}
        >
          {PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>

      <dl className={styles["facts"]}>
        <div>
          <dt>Area</dt>
          <dd>
            <span className={styles["value"]}>
              {plot ? `${fmtNumber(Math.round(plot.areaM2))} m²` : "–"}
            </span>
            {plot && (
              <span className={styles["sub"]}>
                {plot.areaRaiNganWah.rai} rai {plot.areaRaiNganWah.ngan} ngan{" "}
                {plot.areaRaiNganWah.wah} wah
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Zone</dt>
          <dd>
            <span className={styles["chip"]}>
              {zone
                ? `${zone.code} ${zone.name.split(" ")[0] ?? ""}`
                : (scenario.zoneOverride ?? "–")}
            </span>
            <span className={styles["sub"]}>
              Set by the preset. Zone detection comes with map data.
            </span>
          </dd>
        </div>
      </dl>

      <div className={styles["field"]}>
        <span className={styles["fieldLabel"]} id="road-label">
          Road{preset ? `: ${preset.roadName}` : ""}
        </span>
        <div className={styles["stepper"]} role="group" aria-labelledby="road-label">
          <button
            type="button"
            className={styles["stepButton"]}
            aria-label="Narrower road"
            disabled={road !== null && road <= 1}
            onClick={() => {
              setRoadWidth((road ?? 2) - 1);
            }}
          >
            −
          </button>
          <output
            className={`${styles["stepValue"] ?? ""} ${road === null ? (styles["required"] ?? "") : ""}`}
            aria-live="polite"
          >
            {road === null ? "Required" : `${String(road)} m`}
          </output>
          <button
            type="button"
            className={styles["stepButton"]}
            aria-label="Wider road"
            disabled={road !== null && road >= 200}
            onClick={() => {
              setRoadWidth((road ?? 0) + 1);
            }}
          >
            +
          </button>
        </div>
        <p className={styles["sub"]}>
          {scenario.roadWidthSource === "user" ? "Width set by you." : preset?.roadWidthNote}
        </p>
      </div>

      <fieldset className={styles["fieldset"]}>
        <legend className={styles["fieldLabel"]}>Rail station within 500 m</legend>
        {[true, false].map((near) => (
          <label key={String(near)} className={styles["radio"]}>
            <input
              type="radio"
              name="near-station"
              checked={scenario.nearStation === near}
              onChange={() => {
                setNearStation(near);
              }}
            />
            {near ? "Yes" : "No"}
          </label>
        ))}
      </fieldset>

      <fieldset className={styles["fieldset"]}>
        <legend className={styles["fieldLabel"]}>Building type</legend>
        {BUILDING_TYPES.map((t) => (
          <label key={t.id} className={styles["radio"]}>
            <input
              type="radio"
              name="building-type"
              checked={scenario.buildingType === t.id}
              onChange={() => {
                setBuildingType(t.id);
              }}
            />
            {t.label}
          </label>
        ))}
      </fieldset>
    </section>
  );
}
