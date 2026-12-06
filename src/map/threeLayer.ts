// Three.js custom layer on MapLibre (ADR-001/005, DESIGN §2, §10): the envelope (white 30 % with
// red edges), the plot outline, the road edge and the red 45° hatched "removed air" ghost.
// Geometry arrives in local metres (x east, y north, z up) about `origin`; one model matrix maps
// it to Mercator (research R11). Draws only when asked: no render loop outside the carve.
import type { CustomLayerInterface, Map as MapLibreMap } from "maplibre-gl";
import { MercatorCoordinate } from "maplibre-gl";
import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  CanvasTexture,
  DoubleSide,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineLoop,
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
import type { Envelope, LngLat, Vec2 } from "../domain/index.ts";

const LIMIT = 0xc0182a; // --limit
const INK = 0x14181b; // --ink
const CARVE_MS = 900; // DESIGN §9: the carve, ≤ 900 ms
const HATCH_M = 3; // hatch spacing on the ghost

export interface EnvelopeScene {
  origin: LngLat;
  plot: readonly Vec2[];
  frontageEdge: number;
  envelope: Envelope;
  showRemoved: boolean;
  /** A new key plays the carve once (preset loaded, plot confirmed); same key updates instantly. */
  carveKey: string;
}

/** Local metres → CSS pixels in the map container, or null when behind the camera. */
export type Projector = (p: readonly [number, number, number]) => { x: number; y: number } | null;

export interface ThreeLayer {
  layer: CustomLayerInterface;
  update(scene: EnvelopeScene): void;
  /** Called after every frame the layer draws, with a projector for overlay labels. */
  onFrame(listener: (project: Projector) => void): () => void;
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

/** The full-height block of air over the plot: walls and a lid, UVs in metres / HATCH_M. */
function ghostGeometry(plot: readonly Vec2[], heightM: number): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  let run = 0;
  plot.forEach((a, i) => {
    const b = plot[(i + 1) % plot.length] as Vec2;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [u0, u1, v1] = [run / HATCH_M, (run + len) / HATCH_M, heightM / HATCH_M];
    pos.push(
      a[0],
      a[1],
      0,
      b[0],
      b[1],
      0,
      b[0],
      b[1],
      heightM,
      a[0],
      a[1],
      0,
      b[0],
      b[1],
      heightM,
      a[0],
      a[1],
      heightM,
    );
    uv.push(u0, 0, u1, 0, u1, v1, u0, 0, u1, v1, u0, v1);
    run += len;
  });
  // Lid: a fan is enough for the outline (drawn see-through, so concave overlap is invisible).
  const [ox, oy] = plot[0] as Vec2;
  for (let i = 1; i < plot.length - 1; i++) {
    const [bx, by] = plot[i] as Vec2;
    const [cx, cy] = plot[i + 1] as Vec2;
    pos.push(ox, oy, heightM, bx, by, heightM, cx, cy, heightM);
    uv.push(ox / HATCH_M, oy / HATCH_M, bx / HATCH_M, by / HATCH_M, cx / HATCH_M, cy / HATCH_M);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return g;
}

function outline(points: readonly Vec2[], z: number, color: number, closed: boolean): Line {
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new Float32BufferAttribute(
      points.flatMap(([x, y]) => [x, y, z]),
      3,
    ),
  );
  const m = new LineBasicMaterial({ color });
  return closed ? new LineLoop(g, m) : new Line(g, m);
}

function dispose(obj: Object3D): void {
  obj.traverse((o) => {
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
  let finalZ: Float32Array | null = null;
  let carveStart = 0;
  let carveTop = 0;
  let carving = false;
  const lastMvp = new Matrix4();
  const listeners = new Set<(project: Projector) => void>();
  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function rebuild(next: EnvelopeScene, playCarve: boolean): void {
    dispose(root);
    root.clear();
    const { envelope, plot } = next;

    const merc = MercatorCoordinate.fromLngLat({ lng: next.origin[0], lat: next.origin[1] }, 0);
    const s = merc.meterInMercatorCoordinateUnits();
    // Local y points north; Mercator y points south, hence the flip.
    model = new Matrix4().makeTranslation(merc.x, merc.y, merc.z).scale(new Vector3(s, -s, s));

    const ghostH = Math.max(envelope.backLineHeightM, envelope.streetLineHeightM, 10);
    if (next.showRemoved) {
      const hatch = hatchTexture();
      const material = new MeshBasicMaterial({
        color: hatch ? 0xffffff : LIMIT,
        transparent: true,
        opacity: 0.14,
        side: DoubleSide,
        depthWrite: false,
      });
      if (hatch) material.map = hatch;
      root.add(new Mesh(ghostGeometry(plot, ghostH), material));
    }

    root.add(outline(plot, 0.05, LIMIT, true));
    const a = plot[next.frontageEdge] as Vec2;
    const b = plot[(next.frontageEdge + 1) % plot.length] as Vec2;
    root.add(outline([a, b], 0.1, INK, false));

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
      envelopeMesh.add(
        new LineSegments(new EdgesGeometry(g, 1), new LineBasicMaterial({ color: LIMIT })),
      );
      root.add(envelopeMesh);
      finalZ = envelope.mesh.positions.filter((_, i) => i % 3 === 2);
    }

    carving = playCarve && envelopeMesh !== null && !reducedMotion();
    carveTop = ghostH;
    carveStart = performance.now();
    if (!carving) setCarve(1);
  }

  /** t = 0: everything at the top of the block of air; t = 1: the final envelope. */
  function setCarve(t: number): void {
    if (!envelopeMesh || !finalZ) return;
    const attr = envelopeMesh.geometry.getAttribute("position") as BufferAttribute;
    const e = easeCut(t);
    for (let i = 0; i < finalZ.length; i++) {
      const z = finalZ[i] as number;
      attr.setZ(i, z === 0 ? 0 : carveTop + (z - carveTop) * e);
    }
    attr.needsUpdate = true;
    // The edge lines were built from the final shape; show them once the carve settles.
    for (const child of envelopeMesh.children) child.visible = t >= 1;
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
    onAdd(m, gl) {
      map = m;
      renderer = new WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    onRemove() {
      // A basemap switch removes and re-adds the layer: keep the scene, drop only the renderer.
      renderer?.dispose();
      renderer = null;
      map = null;
    },
    render(_gl, args) {
      if (!renderer || !map) return;
      if (carving) {
        const t = Math.min(1, (performance.now() - carveStart) / CARVE_MS);
        setCarve(t);
        if (t >= 1) carving = false;
        else map.triggerRepaint(); // rAF: the browser pauses this while the tab is hidden
      }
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
    update(next) {
      const playCarve = current?.carveKey !== next.carveKey;
      // Any input during the carve skips to the end (DESIGN §2).
      current = next;
      rebuild(next, playCarve);
      map?.triggerRepaint();
    },
    onFrame(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
