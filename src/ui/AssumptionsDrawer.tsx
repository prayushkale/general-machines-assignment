// Assumptions editor (DESIGN §7.3 "editable defaults ▸", US3-5, FR-052). Each field shows its
// range; an out-of-range value is rejected in place (kept in the field, marked, never stored);
// an in-range one applies at once. Focus-trapped; Esc closes (useDrawerKeys).
import { useEffect, useId, useRef, useState } from "react";
import { useStore } from "zustand";
import {
  ASSUMPTION_FIELDS,
  DEFAULT_ASSUMPTIONS,
  MIXED_SPLIT_MESSAGE,
  rangeMessage,
  readField,
  writeField,
  type AssumptionRange,
  type Assumptions,
} from "../domain/index.ts";
import type { AppStore } from "../state/store.ts";
import styles from "./Rail.module.css";
import { useDrawerKeys } from "./useDrawerKeys.ts";

type Field = AssumptionRange["field"];
type SplitField = "retail" | "office";

const shown = (r: AssumptionRange, v: number) => String(Math.round(v * r.scale * 100) / 100);
const rangeText = (r: AssumptionRange) =>
  `${shown(r, r.min)}–${shown(r, r.max)}${r.unit ? ` ${r.unit}` : ""}`;

function drafts(a: Assumptions): Record<Field | SplitField, string> {
  const out = {} as Record<Field | SplitField, string>;
  for (const r of ASSUMPTION_FIELDS) out[r.field] = shown(r, readField(a, r.field));
  out.retail = String(a.mixedSplit.retail);
  out.office = String(a.mixedSplit.office);
  return out;
}

interface Props {
  store: AppStore;
  onClose: () => void;
}

export function AssumptionsDrawer({ store, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const ids = useId();
  const overrides = useStore(store, (s) => s.scenario.assumptions);
  const merged: Assumptions = { ...DEFAULT_ASSUMPTIONS, ...overrides };
  const [draft, setDraft] = useState(() => drafts(merged));
  const [errors, setErrors] = useState<Partial<Record<Field | "mixedSplit", string>>>({});

  useEffect(() => {
    closeButton.current?.focus();
  }, []);
  useDrawerKeys(panel, onClose);

  const setError = (field: Field | "mixedSplit", message: string | undefined) => {
    setErrors((e) => ({ ...e, [field]: message }));
  };

  const edit = (r: AssumptionRange, text: string) => {
    setDraft((d) => ({ ...d, [r.field]: text }));
    const typed = text.trim() === "" ? NaN : Number(text) / r.scale;
    if (!Number.isFinite(typed)) {
      setError(r.field, rangeMessage(r));
      return;
    }
    // Round away the % scaling's float noise (60 / 100 → 0.6, not 0.6000000000000001).
    const value = Math.round(typed * 1e6) / 1e6;
    const next = writeField(merged, r.field, value);
    const patch: Partial<Assumptions> = r.field.startsWith("f2f.")
      ? { f2f: next.f2f }
      : { [r.field]: value };
    const issue = store
      .getState()
      .setAssumptions(patch)
      .find((i) => i.field === r.field);
    setError(r.field, issue?.message);
  };

  const editSplit = (field: SplitField, text: string) => {
    const d = { ...draft, [field]: text };
    setDraft(d);
    const retail = d.retail.trim() === "" ? NaN : Number(d.retail);
    const office = d.office.trim() === "" ? NaN : Number(d.office);
    const issues = store
      .getState()
      .setAssumptions({ mixedSplit: { retail, office, residential: 100 - retail - office } });
    setError(
      "mixedSplit",
      issues.some((i) => i.field === "mixedSplit") ? MIXED_SPLIT_MESSAGE : undefined,
    );
  };

  const reset = () => {
    store.getState().resetAssumptions();
    setDraft(drafts(DEFAULT_ASSUMPTIONS));
    setErrors({});
  };

  const describedBy = (id: string, error: string | undefined) =>
    error ? `${id}-range ${id}-error` : `${id}-range`;

  return (
    <div className={styles["scrim"]} onClick={onClose}>
      <div
        ref={panel}
        className={styles["drawer"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <header className={styles["drawerHead"]}>
          <h2 id={titleId} className={styles["cardTitle"]}>
            Edit assumptions
          </h2>
          <button
            ref={closeButton}
            type="button"
            className={styles["closeButton"]}
            onClick={onClose}
          >
            Close
          </button>
        </header>
        <p className={styles["sub"]}>
          Modelling defaults, not law. Changes apply at once; a value outside its range is not used.
        </p>

        <div className={styles["assumptionFields"]}>
          {ASSUMPTION_FIELDS.map((r) => {
            const id = `${ids}-${r.field}`;
            const error = errors[r.field];
            return (
              <div key={r.field} className={styles["assumptionField"]}>
                <label htmlFor={id} className={styles["fieldLabel"]}>
                  {r.label}
                </label>
                <input
                  id={id}
                  type="number"
                  inputMode="decimal"
                  className={styles["numberInput"]}
                  value={draft[r.field]}
                  min={shown(r, r.min)}
                  max={shown(r, r.max)}
                  step={r.integer ? 1 : "any"}
                  aria-invalid={error ? "true" : "false"}
                  aria-describedby={describedBy(id, error)}
                  onChange={(e) => {
                    edit(r, e.target.value);
                  }}
                />
                <span id={`${id}-range`} className={styles["sub"]}>
                  {rangeText(r)}
                </span>
                {error && (
                  <span id={`${id}-error`} className={styles["fieldError"]} role="alert">
                    {error}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <fieldset className={styles["fieldset"]}>
          <legend className={styles["fieldLabel"]}>Mixed-use split</legend>
          {(["retail", "office"] as const).map((f) => {
            const id = `${ids}-split-${f}`;
            const error = errors.mixedSplit;
            return (
              <div key={f} className={styles["assumptionField"]}>
                <label htmlFor={id} className={styles["fieldLabel"]}>
                  {`Mixed use: ${f} share`}
                </label>
                <input
                  id={id}
                  type="number"
                  inputMode="numeric"
                  className={styles["numberInput"]}
                  value={draft[f]}
                  min={0}
                  max={100}
                  step={1}
                  aria-invalid={error ? "true" : "false"}
                  aria-describedby={describedBy(`${ids}-split`, error)}
                  onChange={(e) => {
                    editSplit(f, e.target.value);
                  }}
                />
              </div>
            );
          })}
          <span id={`${ids}-split-range`} className={styles["sub"]}>
            {`Residential: ${String(merged.mixedSplit.residential)} %`}
          </span>
          {errors.mixedSplit && (
            <span id={`${ids}-split-error`} className={styles["fieldError"]} role="alert">
              {errors.mixedSplit}
            </span>
          )}
        </fieldset>

        <button type="button" className={styles["secondaryButton"]} onClick={reset}>
          Reset to defaults
        </button>
      </div>
    </div>
  );
}
