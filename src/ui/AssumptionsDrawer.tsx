// Assumptions editor (DESIGN §7.3 "editable defaults ▸", US3-5, FR-052). Each field shows its
// range; an out-of-range value is rejected in place (kept in the field, marked, never stored);
// an in-range one applies at once. Typing "350" passes through "35", which is in range and
// applies; so a rejected field puts back the value from before the edit (Stage 8 defect D2).
// The error shows when the edit ends (blur or Enter), never mid-typing, in space kept for it, and
// is announced politely (Stage 9 B1). Focus-trapped; Esc closes (useDrawerKeys).
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useStore } from "zustand";
import {
  ASSUMPTION_FIELDS,
  DEFAULT_ASSUMPTIONS,
  MIXED_SPLIT_MESSAGE,
  rangeMessage,
  rangeText,
  readField,
  shownValue as shown,
  writeField,
  type AssumptionRange,
  type Assumptions,
} from "../domain/index.ts";
import type { AppStore } from "../state/store.ts";
import styles from "./Rail.module.css";
import { useDrawerKeys } from "./useDrawerKeys.ts";
import { ThreadEdge } from "./craft/primitives.tsx";

type Field = AssumptionRange["field"];
type SplitField = "retail" | "office";
type Key = keyof Assumptions;
type ErrorKey = Field | "mixedSplit";

const keyOf = (field: Field): Key => (field.startsWith("f2f.") ? "f2f" : (field as Key));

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
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, string>>>({});
  /** Fields whose edit ended (blur or Enter): only these show their error. */
  const [ended, setEnded] = useState<ReadonlySet<ErrorKey>>(() => new Set());
  /** The values in use when each edit began; an edit ends when its field loses focus. */
  const before = useRef(new Map<Key, Assumptions>());

  useEffect(() => {
    closeButton.current?.focus();
  }, []);
  useDrawerKeys(panel, onClose);

  const setError = (field: ErrorKey, message: string | undefined) => {
    setErrors((e) => ({ ...e, [field]: message }));
    // Typing again hides the error until this edit ends.
    setEnded((s) => {
      if (!s.has(field)) return s;
      const next = new Set(s);
      next.delete(field);
      return next;
    });
  };
  const reveal = (field: ErrorKey) => {
    setEnded((s) => (s.has(field) ? s : new Set(s).add(field)));
  };
  const shownError = (field: ErrorKey) => (ended.has(field) ? errors[field] : undefined);

  const inUse = (): Assumptions => ({
    ...DEFAULT_ASSUMPTIONS,
    ...store.getState().scenario.assumptions,
  });
  const begin = (key: Key) => {
    if (!before.current.has(key)) before.current.set(key, inUse());
  };
  const end = (key: Key) => {
    before.current.delete(key);
  };
  /** Puts back the value from before the edit, if a half-typed one replaced it. */
  const restore = (key: Key) => {
    const was = before.current.get(key);
    if (was && JSON.stringify(inUse()[key]) !== JSON.stringify(was[key])) {
      store.getState().setAssumptions({ [key]: was[key] });
    }
  };

  const edit = (r: AssumptionRange, text: string) => {
    const key = keyOf(r.field);
    begin(key);
    setDraft((d) => ({ ...d, [r.field]: text }));
    const typed = text.trim() === "" ? NaN : Number(text) / r.scale;
    if (!Number.isFinite(typed)) {
      setError(r.field, rangeMessage(r));
      restore(key);
      return;
    }
    // Round away the % scaling's float noise (60 / 100 → 0.6, not 0.6000000000000001); an
    // unscaled value is used as typed, so a whole-number field never accepts 2.0000001.
    const value = r.scale === 1 ? typed : Math.round(typed * 1e6) / 1e6;
    const next = writeField(inUse(), r.field, value);
    const patch: Partial<Assumptions> = r.field.startsWith("f2f.")
      ? { f2f: next.f2f }
      : { [r.field]: value };
    const issue = store
      .getState()
      .setAssumptions(patch)
      .find((i) => i.field === r.field);
    setError(r.field, issue?.message);
    if (issue) restore(key);
  };

  const editSplit = (field: SplitField, text: string) => {
    begin("mixedSplit");
    const d = { ...draft, [field]: text };
    setDraft(d);
    const retail = d.retail.trim() === "" ? NaN : Number(d.retail);
    const office = d.office.trim() === "" ? NaN : Number(d.office);
    const issues = store
      .getState()
      .setAssumptions({ mixedSplit: { retail, office, residential: 100 - retail - office } });
    const rejected = issues.some((i) => i.field === "mixedSplit");
    setError("mixedSplit", rejected ? MIXED_SPLIT_MESSAGE : undefined);
    if (rejected) restore("mixedSplit");
  };

  const reset = () => {
    store.getState().resetAssumptions();
    before.current.clear();
    setDraft(drafts(DEFAULT_ASSUMPTIONS));
    setErrors({});
    setEnded(new Set());
  };

  const describedBy = (id: string, error: string | undefined) =>
    error ? `${id}-range ${id}-error` : `${id}-range`;
  /** Always present, so a message appearing never moves the fields below it. */
  const message = (id: string, error: string | undefined) => (
    <span
      id={`${id}-error`}
      className={[styles["fieldMessage"], error ? styles["fieldError"] : ""].join(" ").trim()}
      aria-live="polite"
    >
      {error ?? ""}
    </span>
  );
  const onEnter = (field: ErrorKey) => (e: KeyboardEvent) => {
    if (e.key === "Enter") reveal(field);
  };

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
        <ThreadEdge />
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
            const error = shownError(r.field);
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
                  onKeyDown={onEnter(r.field)}
                  onBlur={() => {
                    end(keyOf(r.field));
                    reveal(r.field);
                  }}
                />
                <span id={`${id}-range`} className={styles["sub"]}>
                  {rangeText(r)}
                </span>
                {message(id, error)}
              </div>
            );
          })}
        </div>

        <fieldset className={styles["fieldset"]}>
          <legend className={styles["fieldLabel"]}>Mixed-use split</legend>
          {(["retail", "office"] as const).map((f) => {
            const id = `${ids}-split-${f}`;
            const error = shownError("mixedSplit");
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
                  onKeyDown={onEnter("mixedSplit")}
                  onBlur={() => {
                    end("mixedSplit");
                    reveal("mixedSplit");
                  }}
                />
              </div>
            );
          })}
          <span id={`${ids}-split-range`} className={styles["sub"]}>
            <span className={styles["block"]}>
              Whole numbers, 0–100 %; residential takes the rest.
            </span>
            {`Residential: ${String(merged.mixedSplit.residential)} %`}
          </span>
          {message(`${ids}-split`, shownError("mixedSplit"))}
        </fieldset>

        <button type="button" className={styles["secondaryButton"]} onClick={reset}>
          Reset to defaults
        </button>
      </div>
    </div>
  );
}
