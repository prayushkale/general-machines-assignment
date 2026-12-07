import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import type { LimitRow, TypologyId } from "../domain/index.ts";
import {
  loadPlanData,
  loadSiteData,
  loadVacantLots,
  type PlanLoad,
  type SiteLoad,
  type VacantLoad,
} from "../data/loaders.ts";
import { searchPlaces, type Place } from "../data/photon.ts";
import { browserStorage } from "../state/session.ts";
import type { AppStore } from "../state/store.ts";
import { hasPlotToShare, shareUrl } from "../state/urlSync.ts";
import { createNarrator, type Narrator } from "../audio/narrator.ts";
import { createSfx, type Sfx } from "../audio/sfx.ts";
import styles from "./App.module.css";
import { askAi, aiEnabled, type Ask } from "./askApi.ts";
import { AskDrawer } from "./AskDrawer.tsx";
import { describeAi, type Describe } from "./describeApi.ts";
import { AssumptionsDrawer } from "./AssumptionsDrawer.tsx";
import { AssumptionsLine } from "./AssumptionsLine.tsx";
import { ChecklistDrawer } from "./ChecklistDrawer.tsx";
import { CutList } from "./CutList.tsx";
import { DesignDock } from "./DesignDock.tsx";
import { Disclaimer } from "./Disclaimer.tsx";
import { ErrorBoundary } from "./ErrorBoundary.tsx";
import { Juice } from "./Juice.tsx";
import { createMissions, type Missions as MissionsStore } from "./missions.ts";
import { Missions, useMissionTracking } from "./Missions.tsx";
import { Captions, MuteButton } from "./Narration.tsx";
import { createLotFinder } from "./lotFinder.ts";
import { PlotCard } from "./PlotCard.tsx";
import { PlotPanel } from "./PlotPanel.tsx";
import { RuleDrawer } from "./RuleDrawer.tsx";
import { SourcesButton, SourcesDrawer, SourcesLink } from "./SourcesDrawer.tsx";
import { SiteCounter } from "./SiteStatus.tsx";
import { LinkNotice, ShareLink } from "./ShareLink.tsx";
import { Stage, hasWebGL2, type StageStatus } from "./Stage.tsx";
import type { HoveredCut } from "./StageOverlays.tsx";
import type { HighlightKey } from "../map/highlight.ts";
import { StartOver } from "./StartOver.tsx";
import { useShown } from "./useShown.ts";
import { usePlotAnswers } from "./usePlotAnswers.ts";
import { useNarration } from "./useNarration.ts";
import { useUndoKeys } from "./useUndoKeys.ts";
import { useSite } from "./useSite.ts";
import { useStageAnchoring } from "./useStageAnchoring.ts";
import { BlurIn, SetSquareMark } from "./craft/primitives.tsx";

/** The committed snapshot; module-level so `useSite`'s effect sees a stable function. */
const loadCommittedSite = (signal: AbortSignal) => loadSiteData({ signal });
const loadCommittedPlan = () => loadPlanData();
const loadCommittedLots = () => loadVacantLots();
const photonSearch = (query: string, signal: AbortSignal) => searchPlaces(query, { signal });

/** The browser's narrator (PK-68): speech where the browser has it, captions always. It lives as
 * long as the page (StrictMode remounts must not dispose it), so it is never disposed. */
const browserNarrator = () =>
  createNarrator({
    synth: "speechSynthesis" in window ? window.speechSynthesis : null,
    // Blocked storage throws on access; then the mute choice lasts for this visit only.
    storage: browserStorage(),
    gestureTarget: window,
  });

/** Sound effects (PK-69) share narration's mute: one Mute button silences both. */
const browserSfx = (narrator: Narrator) =>
  createSfx({
    AudioContext: "AudioContext" in window ? window.AudioContext : undefined,
    muted: () => narrator.get().muted,
  });

/** Phones (DESIGN §6, < 768 px): the stage is a 52svh strip, too short for a floating card. */
const PHONE = "(width < 768px)";
function usePhone(): boolean {
  const [phone, setPhone] = useState(
    () => typeof window.matchMedia === "function" && window.matchMedia(PHONE).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(PHONE);
    const onChange = () => {
      setPhone(query.matches);
    };
    query.addEventListener("change", onChange);
    return () => {
      query.removeEventListener("change", onChange);
    };
  }, []);
  return phone;
}

/**
 * App shell (DESIGN.md §6, PK-100). The rail holds The Cuts, the Result line and the assumptions;
 * the Plot card floats at the stage's top-left (PlotPanel). Without a working 3D view, and on
 * phones, the Plot card goes back to the top of the rail so the tool stays usable. On a first
 * load with nothing drawn, the stage's "No plot yet" card is the only thing to act on. The stage
 * loads the map chunk after the rail has rendered (results first, SC-007).
 */
export function App({
  store,
  loadSite = loadCommittedSite,
  loadPlan = loadCommittedPlan,
  loadLots = loadCommittedLots,
  search = photonSearch,
  onStartOver,
  aiCheck = aiEnabled,
  ask = askAi,
  describe = describeAi,
  narrator: givenNarrator,
  sfx: givenSfx,
  missions: givenMissions,
  shareLink,
  notice = null,
}: {
  store: AppStore;
  /** "Copy link" (PK-44): the link to copy; main.tsx first writes it to the address bar. */
  shareLink?: () => string;
  /** A toast to open with: a damaged share link (PK-44). */
  notice?: string | null;
  /** "Start over" (PK-58): also clears the saved session; without one, only the store resets. */
  onStartOver?: () => void;
  /** Where the surrounding city comes from; tests pass a stand-in. Aborted on unmount. */
  loadSite?: (signal: AbortSignal) => Promise<SiteLoad>;
  /** The zone map and station buffers, loaded on the first drawn plot (Story 6). */
  loadPlan?: () => Promise<PlanLoad>;
  /** The OSM "possibly vacant" lots (PK-64); tests pass a stand-in. */
  loadLots?: () => Promise<VacantLoad>;
  /** Place search (Photon); tests pass a stand-in. */
  search?: (query: string, signal: AbortSignal) => Promise<Place[]>;
  /** Does the Worker have a Claude key (PK-70)? No: "Ask ✦" stays hidden. Tests pass a stand-in. */
  aiCheck?: () => Promise<boolean>;
  /** Sends one question to /api/ai; tests pass a stand-in. */
  ask?: Ask;
  /** "Describe it in words" (PK-71): /api/ai/parse, shown with the same key check as Ask. */
  describe?: Describe;
  /** Speaks and captions the plot, prompts and the finished building (PK-68). */
  narrator?: Narrator;
  /** Corner click, floor thunks and the pass chime (PK-69); tests pass a stand-in. */
  sfx?: Sfx;
  /** The first-use steps (PK-69), saved in localStorage; tests pass their own. */
  missions?: MissionsStore;
}) {
  // "Find an empty lot" (PK-64), shared by the Plot card and the stage. Made once per mount.
  const [finder] = useState(() => createLotFinder(loadLots));
  const [narrator] = useState(() => givenNarrator ?? browserNarrator());
  const [sfx] = useState(() => givenSfx ?? browserSfx(narrator));
  const [missions] = useState(() => givenMissions ?? createMissions(browserStorage()));
  const stageSection = useRef<HTMLElement>(null);
  const rail = useRef<HTMLElement>(null);
  const evaluation = useStore(store, (s) => s.evaluation);
  const noPlot = useStore(store, (s) => s.scenario.plot.length === 0);
  const lastValid = useStore(store, (s) => s.lastValid);
  const lastValidInput = useStore(store, (s) => s.lastValidInput);
  // The Cuts describes the class the selected design was sized against, like the stage.
  const { shown } = useShown(store);
  const showRemoved = useStore(store, (s) => s.scenario.showRemoved);
  const setShowRemoved = useStore(store, (s) => s.setShowRemoved);
  const selectedDesign = useStore(store, (s) => s.scenario.selectedDesign);
  const setSelectedDesign = useStore(store, (s) => s.setSelectedDesign);
  const [openRow, setOpenRow] = useState<LimitRow | null>(null);
  const [openChecklist, setOpenChecklist] = useState<TypologyId | null>(null);
  const [editingAssumptions, setEditingAssumptions] = useState(false);
  const [asking, setAsking] = useState(false);
  /** Sources drawer (PK-72): null = closed; `focus` = the clause it opened at, if any. */
  const [sources, setSources] = useState<{ focus: string | null } | null>(null);
  /** Tablet (768–1023 px, DESIGN §6): the rail is a collapsible left sheet. */
  const [railOpen, setRailOpen] = useState(false);
  const railToggle = useRef<HTMLButtonElement>(null);
  const drawMode = useStore(store, (s) => s.draw.mode);
  // Same check the stage makes, so the first paint without WebGL2 already shows the rail.
  const [stageStatus, setStageStatus] = useState<StageStatus>(() =>
    hasWebGL2() ? "loading" : "no-webgl",
  );
  /** The stage or the floating Plot card crashed (ErrorBoundary): the rail takes the card back. */
  const [stageCrashed, setStageCrashed] = useState(false);
  const [panelCrashed, setPanelCrashed] = useState(false);
  const phone = usePhone();
  // The Empty lots card owns the stage's top-left slot while it is open (PK-100 AC2).
  const findingLots = useStore(finder, (s) => s.open);
  // The 3D view works (or is still loading): the stage carries the welcome card and the panel.
  // A paused 3D view (context lost) shows neither, so it counts as not working (Stage 9 review).
  const stageWorks = !stageCrashed && (stageStatus === "loading" || stageStatus === "ready");
  const floating = stageWorks && !phone && !panelCrashed;
  // PK-100 AC1: nothing drawn and not drawing: only the "No plot yet" card is shown.
  const blank = noPlot && drawMode === "idle";
  const railShown = !(blank && stageWorks);
  const [canAsk, setCanAsk] = useState(false);
  const nothingToShare = useStore(store, (s) => !hasPlotToShare(s));
  const [openNotice, setOpenNotice] = useState(notice);
  const closeNotice = useCallback(() => {
    setOpenNotice(null);
  }, []);
  const opener = useRef<HTMLButtonElement | null>(null);
  const checklistDesign = lastValid?.designs.find((d) => d.typology === openChecklist);
  const site = useSite(store, loadSite);
  const stationRead = usePlotAnswers(store, site, loadPlan);
  useUndoKeys(store);
  useNarration(store, narrator);
  useStageAnchoring(stageSection, rail);
  useMissionTracking(store, finder, missions);

  useEffect(() => {
    let live = true;
    void aiCheck().then((on) => {
      if (live) setCanAsk(on);
    });
    return () => {
      live = false;
    };
  }, [aiCheck]);

  // Stable, so the drawer's key listener is attached once, not on every render.
  const closeDrawer = useCallback(() => {
    setOpenRow(null);
    setOpenChecklist(null);
    setEditingAssumptions(false);
    setAsking(false);
    setSources(null);
    opener.current?.focus();
  }, []);

  const closeRail = useCallback(() => {
    setRailOpen(false);
    railToggle.current?.focus();
  }, []);

  // Start over with the tablet sheet open hides the rail: close the sheet (and its scrim) too.
  // Adjusted while rendering (react.dev "adjusting state when a prop changes"), not in an effect.
  const [railWasShown, setRailWasShown] = useState(railShown);
  if (railWasShown !== railShown) {
    setRailWasShown(railShown);
    if (!railShown) setRailOpen(false);
  }

  // PK-100: Draw, the example, Clear plot and Undo swap the "No plot yet" card and the Plot card,
  // removing the button that was pressed, and the new card mounts already in its new state, so
  // its own focus effects never see a change. Keep keyboard focus on the card that is now shown
  // (Stage 9 D1, PK-57), only when focus was actually lost.
  const wasBlank = useRef(blank);
  useEffect(() => {
    if (wasBlank.current === blank) return;
    wasBlank.current = blank;
    const active = document.activeElement;
    if (active !== null && active !== document.body) return;
    const home = [...document.querySelectorAll<HTMLElement>("[data-focus-home]")].find(
      (el) => el.closest("[hidden]") === null,
    );
    // No scroll: below 768 px the rail sits under the stage, and the plot is meant to be seen.
    home?.focus({ preventScroll: true });
  }, [blank]);

  // Close the tablet rail sheet when drawing begins so the map is unobstructed, and hand keyboard
  // focus to the map canvas (or toggle button) instead of dropping it to document.body.
  const prevDrawMode = useRef(drawMode);
  useEffect(() => {
    const started = drawMode === "drawing" && prevDrawMode.current !== "drawing";
    prevDrawMode.current = drawMode;
    if (!started || !railOpen) return;
    setRailOpen(false);
    const canvas = stageSection.current?.querySelector<HTMLElement>(".maplibregl-canvas");
    (canvas ?? railToggle.current)?.focus();
  }, [drawMode, railOpen]);

  // Also close the tablet rail sheet when "Find an empty lot" opens its stage card, so the sheet
  // never covers the Empty lots card (Stage 9 review).
  useEffect(() => {
    let wasOpen = finder.getState().open;
    return finder.subscribe((next) => {
      if (next.open && !wasOpen) setRailOpen(false);
      wasOpen = next.open;
    });
  }, [finder]);

  // Esc closes the tablet rail sheet when no modal right drawer is open on top of it, and no
  // inner control (PlaceSearch, StartOver) already handled Escape.
  const anyDrawerOpen = Boolean(
    openRow || checklistDesign || editingAssumptions || asking || sources,
  );
  useEffect(() => {
    if (!railOpen || anyDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) closeRail();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [railOpen, anyDrawerOpen, closeRail]);

  // PK-104: the geometric cut row under the pointer or focus. A drawer on top (or no plot)
  // clears the leader line and highlight without forgetting the row.
  const [hoveredCut, setHoveredCut] = useState<HoveredCut | null>(null);
  const hoverCut = useCallback((key: HighlightKey | null, row: HTMLButtonElement | null) => {
    // The same row again (focus after hover, a click) keeps its object: no leader replay.
    setHoveredCut((prev) =>
      prev?.key === key && prev.row === row ? prev : key && row ? { key, row } : null,
    );
  }, []);
  // A cleared plot forgets the row (its button is gone), so a new plot starts unlit.
  if (noPlot && hoveredCut) setHoveredCut(null);

  return (
    <div className={styles["app"]} data-rail={railShown ? "shown" : "hidden"}>
      <header className={styles["topbar"]}>
        <div className={styles["topLeft"]}>
          <button
            ref={railToggle}
            type="button"
            className={styles["railToggle"]}
            aria-expanded={railOpen}
            aria-controls="rail-sheet"
            onClick={() => {
              setRailOpen((open) => !open);
            }}
          >
            The cuts
          </button>
          <p className={styles["wordmark"]}>
            <SetSquareMark />
            Buildable Bangkok <span className={styles["byline"]}>· GM assignment</span>
          </p>
        </div>
        <div className={styles["actions"]}>
          <SourcesButton
            onOpen={(button) => {
              opener.current = button;
              setSources({ focus: null });
            }}
          />
          <ShareLink
            link={shareLink ?? (() => shareUrl(store.getState(), window.location.href))}
            disabled={nothingToShare}
          />
          <MuteButton narrator={narrator} />
          <StartOver onStartOver={onStartOver ?? store.getState().startOver} />
        </div>
      </header>

      {railOpen && railShown && (
        <div
          className={styles["railScrim"]}
          data-rail-scrim=""
          aria-hidden="true"
          onClick={closeRail}
        />
      )}
      <aside
        id="rail-sheet"
        ref={rail}
        className={styles["rail"]}
        data-sheet-open={railOpen}
        hidden={!railShown}
        aria-label="The cuts"
      >
        <ErrorBoundary panel="Rail">
          <div className={styles["railHead"]}>
            <h1 className={styles["title"]}>
              <BlurIn text={floating ? "The cuts" : "Your plot"} />
            </h1>
            <button
              type="button"
              className={styles["railClose"]}
              aria-label="Close the cuts"
              onClick={closeRail}
            >
              Close
            </button>
          </div>
          {!floating && (
            <>
              <Missions missions={missions} />
              <PlotCard
                store={store}
                search={search}
                finder={finder}
                describe={canAsk ? describe : undefined}
                station={stationRead}
              />
              <h2 className={styles["sectionTitle"]}>
                <BlurIn text="The cuts" />
              </h2>
            </>
          )}
          <SourcesLink
            onOpen={(button) => {
              opener.current = button;
              setSources({ focus: null });
            }}
          />
          <CutList
            evaluation={evaluation}
            lastValid={shown}
            noPlot={noPlot}
            onOpenRule={(row, button) => {
              opener.current = button;
              setOpenRow(row);
            }}
            showRemoved={showRemoved}
            onToggleRemoved={setShowRemoved}
            onHoverCut={hoverCut}
          />
          <AssumptionsLine
            store={store}
            onEdit={(button) => {
              opener.current = button;
              setEditingAssumptions(true);
            }}
          />
        </ErrorBoundary>
      </aside>

      <section ref={stageSection} className={styles["stage"]} aria-label="Map and 3D view">
        <ErrorBoundary
          panel="Stage"
          onError={() => {
            setStageCrashed(true);
          }}
        >
          <Stage
            store={store}
            site={site}
            finder={finder}
            search={search}
            onStatus={setStageStatus}
            hoveredCut={anyDrawerOpen || noPlot ? null : hoveredCut}
            plotPanel={
              floating &&
              !blank &&
              !findingLots && (
                // Its own boundary: a Plot card crash must not take the map down (and the rail
                // then takes the card back).
                <ErrorBoundary
                  panel="Plot card"
                  onError={() => {
                    setPanelCrashed(true);
                  }}
                >
                  <PlotPanel
                    store={store}
                    search={search}
                    finder={finder}
                    describe={canAsk ? describe : undefined}
                    station={stationRead}
                    intro={<Missions missions={missions} inline />}
                  />
                </ErrorBoundary>
              )
            }
          />
        </ErrorBoundary>
        <ErrorBoundary panel="Design dock">
          <DesignDock
            evaluation={lastValid}
            selected={selectedDesign}
            onSelect={setSelectedDesign}
            onOpenChecklist={(typology, button) => {
              opener.current = button;
              setOpenChecklist(typology);
            }}
            {...(canAsk && {
              onOpenAsk: (button: HTMLButtonElement) => {
                opener.current = button;
                setAsking(true);
              },
            })}
          />
        </ErrorBoundary>
      </section>
      <Captions narrator={narrator} stage={stageSection} />
      <Juice store={store} sfx={sfx} />

      {openRow && (
        <ErrorBoundary panel="Rule drawer">
          <RuleDrawer
            row={openRow}
            onClose={closeDrawer}
            onOpenSource={(clauseId) => {
              // Swap drawers; the opener stays the cut row, so closing Sources returns there.
              setOpenRow(null);
              setSources({ focus: clauseId });
            }}
          />
        </ErrorBoundary>
      )}

      {checklistDesign && (
        <ErrorBoundary panel="Checklist drawer">
          <ChecklistDrawer
            design={checklistDesign}
            designs={lastValid?.designs}
            place={lastValidInput?.presetId ?? lastValidInput?.roadName}
            stale={evaluation?.status === "invalid"}
            onClose={closeDrawer}
          />
        </ErrorBoundary>
      )}

      {asking && lastValid && (
        <ErrorBoundary panel="Ask drawer">
          <AskDrawer
            evaluation={lastValid}
            stale={evaluation?.status === "invalid"}
            ask={ask}
            onClose={closeDrawer}
          />
        </ErrorBoundary>
      )}

      {sources && (
        <ErrorBoundary panel="Sources drawer">
          <SourcesDrawer focusId={sources.focus} onClose={closeDrawer} />
        </ErrorBoundary>
      )}

      {editingAssumptions && (
        <ErrorBoundary panel="Assumptions drawer">
          <AssumptionsDrawer store={store} onClose={closeDrawer} />
        </ErrorBoundary>
      )}

      {openNotice && <LinkNotice message={openNotice} onClose={closeNotice} />}

      <ErrorBoundary panel="Disclaimer">
        <Disclaimer>
          <SiteCounter site={site} />
        </Disclaimer>
      </ErrorBoundary>
    </div>
  );
}
