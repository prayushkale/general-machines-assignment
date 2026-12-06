// The stage (DESIGN §6, §8 Stage row; T036). Light on purpose: it checks WebGL2, then loads the
// map chunk (MapLibre + Three) with import() from an effect, i.e. after the rail has rendered
// (AC7). Without WebGL2, or after the 3D context is lost, it shows a message and the rail works.
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import { toLocal } from "../domain/index.ts";
import type { StageMap, ViewMode } from "../map/maplibre.ts";
import { PRESETS } from "../state/presets.ts";
import type { AppStore } from "../state/store.ts";
import styles from "./Stage.module.css";
import { StageOverlays } from "./StageOverlays.tsx";

type Status = "loading" | "ready" | "no-webgl" | "context-lost";

const NO_3D = "3D isn't available in this browser. Results are still shown.";

function hasWebGL2(): boolean {
  try {
    return document.createElement("canvas").getContext("webgl2") !== null;
  } catch {
    return false;
  }
}

export function Stage({ store }: { store: AppStore }) {
  const container = useRef<HTMLDivElement>(null);
  const [stageMap, setStageMap] = useState<StageMap | null>(null);
  // Checked once at mount; jsdom and old browsers have no WebGL2.
  const [webgl2] = useState(hasWebGL2);
  const [status, setStatus] = useState<Status>(webgl2 ? "loading" : "no-webgl");
  const [basemap, setBasemap] = useState<"loading" | "loaded" | "fallback">("loading");
  const [mode, setMode] = useState<ViewMode>("3d");

  const presetId = useStore(store, (s) => s.presetId);
  const plot = useStore(store, (s) => s.scenario.plot);
  const showRemoved = useStore(store, (s) => s.scenario.showRemoved);
  const roadWidthM = useStore(store, (s) => s.scenario.roadWidthM);
  const lastValid = useStore(store, (s) => s.lastValid);
  const origin = useMemo(() => toLocal(plot).origin, [plot]);
  const roadName = PRESETS.find((p) => p.id === presetId)?.roadName ?? "Road";

  // Create the map once; input changes only update it (keeps the camera, US3-6).
  useEffect(() => {
    if (!webgl2) return;
    let cancelled = false;
    let created: StageMap | null = null;
    void import("../map/maplibre.ts")
      .then(({ createStageMap }) => {
        if (cancelled || !container.current) return;
        created = createStageMap({
          container: container.current,
          initialPlot: store.getState().scenario.plot,
          onContextLost: () => {
            setStatus("context-lost");
          },
          onBasemap: setBasemap,
        });
        setStageMap(created);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("no-webgl");
      });
    return () => {
      cancelled = true;
      created?.destroy();
    };
  }, [store, webgl2]);

  useEffect(() => {
    if (!stageMap || !lastValid) return;
    stageMap.update(
      {
        origin,
        plot: lastValid.plot.ccwLocal,
        frontageEdge: lastValid.plot.frontageEdge,
        envelope: lastValid.envelope,
        showRemoved,
        carveKey: presetId,
      },
      plot,
    );
  }, [stageMap, lastValid, origin, plot, showRemoved, presetId]);

  const failed = status === "no-webgl" || status === "context-lost";

  return (
    <div
      className={styles["stage"]}
      data-status={status}
      data-envelope-area={lastValid ? Math.round(lastValid.envelope.insetAreaM2) : undefined}
    >
      <div ref={container} className={styles["map"]} hidden={failed} />
      {failed && (
        <div className={styles["message"]} role="alert">
          {NO_3D}
        </div>
      )}
      {status === "ready" && stageMap && lastValid && (
        <StageOverlays
          stageMap={stageMap}
          evaluation={lastValid}
          roadName={roadName}
          roadWidthM={roadWidthM ?? 0}
          mode={mode}
          onMode={(m) => {
            setMode(m);
            stageMap.setView(m);
          }}
        />
      )}
      {status === "ready" && basemap === "fallback" && (
        <p className={styles["chip"]} data-position="top-left">
          The basemap could not load; plot and results still work.
        </p>
      )}
    </div>
  );
}
