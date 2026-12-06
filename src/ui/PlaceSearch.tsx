// Place search in the Plot card (FR-003, AC3, T068): debounced 300 ms, at least 3 characters,
// newest query wins. A failure says so in place and the presets still work.
import { useEffect, useId, useState } from "react";
import type { Place } from "../data/photon.ts";
import styles from "./Rail.module.css";

const DEBOUNCE_MS = 300;
const MIN_CHARS = 3;
export const SEARCH_FAILED = "Search unavailable, use a preset or pan the map";

type Status = "idle" | "searching" | "done" | "failed";

export function PlaceSearch({
  search,
  onPick,
}: {
  search: (query: string, signal: AbortSignal) => Promise<Place[]>;
  onPick: (place: Place) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [places, setPlaces] = useState<Place[]>([]);
  /** Highlighted option for ↑/↓ (WAI-ARIA combobox pattern); focus stays on the input. */
  const [active, setActive] = useState(-1);
  const listId = useId();

  useEffect(() => {
    const q = query.trim();
    if (q.length < MIN_CHARS) return;
    const ctl = new AbortController();
    const timer = window.setTimeout(() => {
      setStatus("searching");
      search(q, ctl.signal).then(
        (found) => {
          if (ctl.signal.aborted) return;
          setPlaces(found);
          setActive(-1);
          setStatus("done");
        },
        (error: unknown) => {
          if (ctl.signal.aborted) return;
          console.error(error);
          setPlaces([]);
          setStatus("failed");
        },
      );
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      ctl.abort();
    };
  }, [query, search]);

  const open = status === "done" && places.length > 0;
  const optionId = (i: number) => `${listId}-option-${String(i)}`;
  const pick = (p: Place) => {
    onPick(p);
    setStatus("idle");
  };
  return (
    <div className={styles["field"]}>
      <label className={styles["fieldLabel"]} htmlFor={`${listId}-input`}>
        Search a place
      </label>
      <input
        id={`${listId}-input`}
        className={styles["select"]}
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-busy={status === "searching"}
        autoComplete="off"
        placeholder="e.g. Silom"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          if (e.target.value.trim().length < MIN_CHARS) {
            setStatus("idle");
            setPlaces([]);
          }
        }}
        onKeyDown={(e) => {
          if (!open) return;
          const n = places.length;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActive((i) => (i < 0 && step < 0 ? n - 1 : (i + step + n) % n));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            const p = places[active];
            if (p) pick(p);
          } else if (e.key === "Escape") {
            e.preventDefault();
            setStatus("idle");
          }
        }}
      />
      {status === "searching" && <p className={styles["sub"]}>Searching…</p>}
      {status === "failed" && (
        <p className={styles["sub"]} role="status">
          {SEARCH_FAILED}
        </p>
      )}
      {status === "done" && places.length === 0 && (
        <p className={styles["sub"]} role="status">
          No place found
        </p>
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label="Places"
        className={styles["places"]}
        hidden={!open}
      >
        {places.map((p, i) => (
          <li
            key={`${p.label}-${String(i)}`}
            id={optionId(i)}
            role="option"
            aria-selected={i === active}
            className={styles["place"]}
            onClick={() => {
              pick(p);
            }}
          >
            {p.label}
            {p.detail && <span className={styles["sub"]}> {p.detail}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
