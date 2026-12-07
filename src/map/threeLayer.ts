// Three.js custom layer on MapLibre (ADR-001/005, DESIGN §2, §10): the envelope (white 30 % with
// 1.5 px red edges), the 2 px plot outline, the 4 px dashed road edge and the red 45° hatched
// "removed air" ghost. Geometry arrives in local metres (x east, y north, z up) about `origin`;
// one model matrix maps it to Mercator (research R11). Draws only when asked: no render loop
// outside the carve. WebGL lines are 1 px, so outlines use three's LineSegments2 (screen-space
// widths in CSS px, scaled by the canvas pixel ratio every frame).
import type { CustomLayerInterface, Map as MapLibreMap } from "maplibre-gl";
import { MercatorCoordinate } from "maplibre-gl";
import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  CanvasTexture,
  DoubleSide,
  EdgesGeometry,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  RepeatWrapping,
  Scene,
  Vector3,
  Vector4,
  WebGLRenderer,
  type Material,
  type Object3D,
} from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import type { Design, Envelope, LngLat, Vec2 } from "../domain/index.ts";
import { createBuildClock, DROP_M, type BuildFrame, type BuildState } from "./cinematic.ts";
import { ghostGeometry, plotFill } from "./ghost.ts";
import { highlightGeometry, type HighlightKey } from "./highlight.ts";
import { floorMeshes } from "./massing.ts";

const LIMIT = 0xc0182a; // --limit
const INK = 0x14181b; // --ink
// PK-54 signature "String line": before the carve, the red plot outline runs peg to peg like a
// surveyor's string, then snaps taut (one small overshoot). DESIGN §2 / §9. The build's timing
// (string → carve → floors → totals) lives in cinematic.ts (PK-67).
const STRING_DRAW = 0.6; // share of the string time spent running the string; the rest is the snap
// DESIGN §10 line widths, CSS px.
const PLOT_PX = 2;
const ROAD_PX = 4;
const EDGE_PX = 1.5;
/** PK-104: the governed faces of a hovered cut, in --limit red (DESIGN §2). */
const HIGHLIGHT_OPACITY = 0.38;

export interface EnvelopeScene {
  origin: LngLat;
  plot: readonly Vec2[];
  frontageEdge: number;
  envelope: Envelope;
  /** The selected design, drawn as massings coloured by use inside the envelope (T048). */
  design: Design | null;
  showRemoved: boolean;
  /** A new key plays the build once (preset loaded, plot confirmed); same key updates instantly. */
  carveKey: string;
}

/** Local metres → CSS pixels in the map container, or null when behind the camera. */
export type Projector = (p: readonly [number, number, number]) => { x: number; y: number } | null;

export interface ThreeLayer {
  layer: CustomLayerInterface;
  update(scene: EnvelopeScene): void;
  /** No plot (empty stage, or a new plot being drawn): draw nothing. */
  clear(): void;
  /** Called after every frame the layer draws, with a projector for overlay labels. */
  onFrame(listener: (project: Projector) => void): () => void;
  /** Plays the current scene's build again ("Replay build", PK-67). */
  replay(): void;
  /** Ends a playing build at once (any input, AC3). Returns whether one was playing. */
  skip(): boolean;
  /** The build's progress while it plays, then "ready" once it has landed. */
  onBuild(listener: (state: BuildState) => void): () => void;
  /** PK-104: light the faces a hovered cut governs (null: none). */
  setHighlight(key: HighlightKey | null): void;
  /** The lit faces' centroid in local metres, for the leader line; null when nothing is lit. */
  highlightAnchor(): [number, number, number] | null;
}

const easeCut = (t: number) => 1 - Math.pow(1 - t, 3); // close to --ease-cut's soft stop

function hatchTexture(): CanvasTexture | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.strokeStyle = "#c0182a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  // 45° lines that tile seamlessly.
  for (const o of [-32, 0, 32]) {
    ctx.moveTo(o, 32);
    ctx.lineTo(o + 32, 0);
  }
  ctx.stroke();
  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

function hatchMaterial(opacity: number): MeshBasicMaterial {
  const hatch = hatchTexture();
  const material = new MeshBasicMaterial({
    color: hatch ? 0xffffff : LIMIT,
    transparent: true,
    opacity,
    side: DoubleSide,
    depthWrite: false,
  });
  if (hatch) material.map = hatch;
  return material;
}

/** Screen-space wide line segments; `xyz` holds start/end pairs. Width in CSS px. */
function fatLines(geometry: LineSegmentsGeometry, color: number, px: number, dashed = false) {
  const material = new LineMaterial({ color, linewidth: px, dashed, dashSize: 3, gapSize: 2 });
  material.userData["px"] = px;
  const line = new LineSegments2(geometry, material);
  if (dashed) line.computeLineDistances();
  return line;
}

/** Segment pairs along a ring (closed) or polyline, at height z. */
function segments(points: readonly Vec2[], z: number, closed: boolean): number[] {
  const out: number[] = [];
  const n = closed ? points.length : points.length - 1;
  for (let i = 0; i < n; i++) {
    const a = points[i] as Vec2;
    const b = points[(i + 1) % points.length] as Vec2;
    out.push(a[0], a[1], z, b[0], b[1], z);
  }
  return out;
}

/** Frees every mesh's and line's GPU buffers under obj (floor edges are LineSegments, not Mesh). */
export function disposeTree(obj: Object3D): void {
  obj.traverse((o) => {
    // LineSegments2 is a Mesh too; plain LineSegments is a Line.
    if (o instanceof Mesh || o instanceof Line) {
      (o.geometry as BufferGeometry).dispose();
      const mats = (Array.isArray(o.material) ? o.material : [o.material]) as Material[];
      for (const m of mats) {
        if (m instanceof MeshBasicMaterial) m.map?.dispose();
        m.dispose();
      }
    }
  });
}

export function createThreeLayer(): ThreeLayer {
  let map: MapLibreMap | null = null;
  let renderer: WebGLRenderer | null = null;
  const camera = new Camera();
  const scene = new Scene();
  const root = new Group();
  scene.add(root);

  let model = new Matrix4();
  let current: EnvelopeScene | null = null;
  let envelopeMesh: Mesh | null = null;
  let massing: Group | null = null;
  /** The massing's floor meshes, grouped by level, bottom first (the build stacks them). */
  let floors: Mesh[][] = [];
  let finalZ: Float32Array | null = null;
  let plotLine: LineSegments2 | null = null;
  let plotCentre: [number, number] = [0, 0];
  let plotSegments = 0;
  let carveTop = 0;
  let carveDone = true;
  let highlightKey: HighlightKey | null = null;
  let highlightMesh: Mesh | null = null;
  let highlightAt: [number, number, number] | null = null;
  const lastMvp = new Matrix4();
  const listeners = new Set<(project: Projector) => void>();
  const buildListeners = new Set<(state: BuildState) => void>();
  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** The build playing (PK-67): string line → carve → floors → totals, on one clock. */
  const clock = createBuildClock(() => performance.now(), reducedMotion);

  function rebuild(next: EnvelopeScene): void {
    disposeTree(root);
    root.clear();
    highlightMesh = null;
    const { envelope, plot } = next;

    const merc = MercatorCoordinate.fromLngLat({ lng: next.origin[0], lat: next.origin[1] }, 0);
    const s = merc.meterInMercatorCoordinateUnits();
    // Local y points north; Mercator y points south, hence the flip.
    model = new Matrix4().makeTranslation(merc.x, merc.y, merc.z).scale(new Vector3(s, -s, s));

    const ghostH = Math.max(envelope.backLineHeightM, envelope.streetLineHeightM, 10);
    if (next.showRemoved) {
      root.add(new Mesh(ghostGeometry(plot, envelope, ghostH), hatchMaterial(0.14)));
    }
    // No buildable area (spec edge case, AC5): the whole plot is setback, so it is hatched on the
    // ground whatever the toggle says, and the plot outline is dashed.
    const empty = envelope.insetPolygon.length === 0;
    if (empty) root.add(new Mesh(plotFill(plot, 0.02), hatchMaterial(0.35)));

    plotLine = fatLines(
      new LineSegmentsGeometry().setPositions(segments(plot, 0.05, true)),
      LIMIT,
      PLOT_PX,
      empty,
    );
    plotSegments = plot.length;
    plotCentre = [
      plot.reduce((n, p) => n + p[0], 0) / Math.max(1, plot.length),
      plot.reduce((n, p) => n + p[1], 0) / Math.max(1, plot.length),
    ];
    root.add(plotLine);
    const a = plot[next.frontageEdge] as Vec2;
    const b = plot[(next.frontageEdge + 1) % plot.length] as Vec2;
    root.add(
      fatLines(
        new LineSegmentsGeometry().setPositions(segments([a, b], 0.1, false)),
        INK,
        ROAD_PX,
        true,
      ),
    );

    envelopeMesh = null;
    finalZ = null;
    if (envelope.mesh.indices.length > 0) {
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(envelope.mesh.positions.slice(), 3));
      g.setIndex(new BufferAttribute(envelope.mesh.indices, 1));
      envelopeMesh = new Mesh(
        g,
        new MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.3,
          side: DoubleSide,
          depthWrite: false,
        }),
      );
      const edges = new EdgesGeometry(g, 1);
      envelopeMesh.add(
        fatLines(new LineSegmentsGeometry().fromEdgesGeometry(edges), LIMIT, EDGE_PX),
      );
      edges.dispose();
      root.add(envelopeMesh);
      finalZ = envelope.mesh.positions.filter((_, i) => i % 3 === 2);
    }

    // The design: one prism per floor in its use colour, a faint darker line at each floor edge.
    massing = null;
    floors = [];
    if (next.design) {
      massing = new Group();
      const byLevel = new Map<number, Mesh[]>();
      for (const mesh of floorMeshes(next.design)) {
        const level = mesh.userData["level"] as number;
        byLevel.set(level, [...(byLevel.get(level) ?? []), mesh]);
        const edges = new EdgesGeometry(mesh.geometry, 30);
        mesh.add(
          new LineSegments(
            edges,
            new LineBasicMaterial({ color: INK, transparent: true, opacity: 0.35 }),
          ),
        );
        massing.add(mesh);
      }
      floors = [...byLevel.keys()].sort((x, y) => x - y).map((l) => byLevel.get(l) ?? []);
      root.add(massing);
    }

    carveTop = ghostH;
    buildHighlight();
    // A what-if tweak mid-build keeps the build going on the new geometry.
    applyFrame(clock.frame(floors.length));
  }

  /** (Re)builds the lit faces for the current scene; freed with the root on every rebuild. */
  function buildHighlight(): void {
    if (highlightMesh) {
      root.remove(highlightMesh);
      disposeTree(highlightMesh);
    }
    highlightMesh = null;
    highlightAt = null;
    if (!current || !highlightKey) return;
    const h = highlightGeometry(current.plot, current.envelope, highlightKey);
    if (!h) return;
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(h.positions, 3));
    highlightMesh = new Mesh(
      g,
      new MeshBasicMaterial({
        color: LIMIT,
        transparent: true,
        opacity: HIGHLIGHT_OPACITY,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    // Drawn over the white envelope (same depth), and hidden until the carve settles.
    highlightMesh.renderOrder = 1;
    highlightMesh.visible = carveDone;
    highlightAt = h.centroid;
    root.add(highlightMesh);
  }

  function applyFrame(f: BuildFrame): void {
    setString(f.string);
    setCarve(f.carve);
    setFloors(f.floors);
  }

  /** Start the build from the beginning; with reduced motion it lands at once (AC3). */
  function play(key: string): void {
    clock.play(key);
    applyFrame(clock.frame(floors.length));
  }

  /** Each floor appears when its turn comes and falls DROP_M onto the one below (ease-out). */
  function setFloors(progress: readonly number[]): void {
    floors.forEach((meshes, i) => {
      const p = progress[i] ?? 1;
      for (const mesh of meshes) {
        mesh.visible = p > 0;
        mesh.position.z = DROP_M * (1 - easeCut(p));
      }
    });
  }

  function report(state: BuildState): void {
    for (const l of buildListeners) l(state);
  }

  /** The string line: t = 0 nothing strung; draw phase runs the string edge by edge, then the
   *  slack outline snaps taut about the plot's centre (scale 1.04 → a small dip → 1). */
  function setString(t: number): void {
    if (!plotLine) return;
    const g = plotLine.geometry;
    if (t >= 1) {
      g.instanceCount = Infinity;
      plotLine.scale.set(1, 1, 1);
      plotLine.position.set(0, 0, 0);
      return;
    }
    const drawn = Math.min(1, t / STRING_DRAW);
    g.instanceCount = Math.max(1, Math.ceil(plotSegments * drawn));
    const u = t <= STRING_DRAW ? 0 : (t - STRING_DRAW) / (1 - STRING_DRAW);
    const k = 1 + 0.04 * (1 - u) * Math.cos(u * Math.PI * 2.5);
    plotLine.scale.set(k, k, 1);
    plotLine.position.set(plotCentre[0] * (1 - k), plotCentre[1] * (1 - k), 0);
  }

  /** t = 0: everything at the top of the block of air; t = 1: the final envelope. */
  function setCarve(t: number): void {
    // The edge lines and lit faces were built from the final shape; show them once it settles.
    carveDone = t >= 1;
    if (highlightMesh) highlightMesh.visible = carveDone;
    if (!envelopeMesh || !finalZ) return;
    const attr = envelopeMesh.geometry.getAttribute("position") as BufferAttribute;
    const e = easeCut(t);
    for (let i = 0; i < finalZ.length; i++) {
      const z = finalZ[i] as number;
      attr.setZ(i, z === 0 ? 0 : carveTop + (z - carveTop) * e);
    }
    attr.needsUpdate = true;
    for (const child of envelopeMesh.children) child.visible = carveDone;
  }

  const project: Projector = ([x, y, z]) => {
    if (!map) return null;
    const v = new Vector4(x, y, z, 1).applyMatrix4(lastMvp);
    if (v.w <= 0) return null;
    const canvas = map.getCanvas();
    return {
      x: ((v.x / v.w + 1) / 2) * canvas.clientWidth,
      y: ((1 - v.y / v.w) / 2) * canvas.clientHeight,
    };
  };

  const layer: CustomLayerInterface = {
    id: "envelope-3d",
    type: "custom",
    renderingMode: "3d",
    // Added on every style load: the first basemap, the haze fallback, and the style MapLibre
    // rebuilds after a lost WebGL context is restored. Each time it gets a fresh renderer, which
    // uploads the kept scene's geometry and textures to the (new) GPU context.
    onAdd(m, gl) {
      map = m;
      renderer = new WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    onRemove() {
      // A style switch or a lost context removes the layer: keep the scene, drop the renderer.
      renderer?.dispose();
      renderer = null;
      map = null;
    },
    render(gl, args) {
      if (!renderer || !map) return;
      const { frame, state } = clock.tick(floors.length);
      if (state) {
        applyFrame(frame);
        report(state);
        // rAF: the browser pauses this while the tab is hidden.
        if (state.phase === "playing") map.triggerRepaint();
      }
      // Follow canvas resizes: three keeps its own viewport, and wide lines need the real size.
      renderer.setViewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      const pxRatio = gl.drawingBufferWidth / Math.max(1, map.getCanvas().clientWidth);
      root.traverse((o) => {
        if (o instanceof LineSegments2) {
          o.material.linewidth = (o.material.userData["px"] as number) * pxRatio;
        }
      });
      // Mercator [0, 1] coordinates pair with defaultProjectionData.mainMatrix (MapLibre's
      // custom-layer examples); modelViewProjectionMatrix works in pixel world units.
      lastMvp.fromArray(args.defaultProjectionData.mainMatrix).multiply(model);
      camera.projectionMatrix.copy(lastMvp);
      renderer.resetState();
      renderer.render(scene, camera);
      for (const l of listeners) l(project);
    },
  };

  return {
    layer,
    setHighlight(key) {
      if (key === highlightKey) return;
      highlightKey = key;
      buildHighlight();
      map?.triggerRepaint();
    },
    highlightAnchor() {
      return highlightMesh?.visible ? highlightAt : null;
    },
    update(next) {
      const isNew = current?.carveKey !== next.carveKey;
      current = next;
      // A new place: a new build (a still-playing one for the old place is dropped, not ended).
      if (isNew) clock.drop();
      rebuild(next);
      if (isNew) play(next.carveKey);
      map?.triggerRepaint();
    },
    replay() {
      if (!current) return;
      play(current.carveKey);
      map?.triggerRepaint();
    },
    skip() {
      if (!clock.skip()) return false;
      applyFrame(clock.frame(floors.length));
      map?.triggerRepaint();
      return true;
    },
    onBuild(listener) {
      buildListeners.add(listener);
      return () => buildListeners.delete(listener);
    },
    clear() {
      disposeTree(root);
      root.clear();
      current = null;
      envelopeMesh = null;
      // The hovered cut (if any) stays chosen: the next scene lights it again.
      highlightMesh = null;
      highlightAt = null;
      carveDone = true;
      massing = null;
      floors = [];
      finalZ = null;
      // Nothing is built for no plot: the stage resets the build's progress itself.
      clock.drop();
      map?.triggerRepaint();
    },
    onFrame(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
