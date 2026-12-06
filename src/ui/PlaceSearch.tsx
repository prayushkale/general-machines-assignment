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
            role="option"
            aria-selected={false}
            tabIndex={0}
            className={styles["place"]}
            onClick={() => {
              onPick(p);
              setStatus("idle");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                onPick(p);
                setStatus("idle");
              }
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
