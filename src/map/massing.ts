// The selected design as 3D massings (DESIGN §10, T048): each floor above ground is a prism of
// its footprint from its base to its top, filled in its use colour. Basements are not drawn.
// A failing design is drawn faded, so it never reads as a valid building (AC6).
import { ExtrudeGeometry, Mesh, MeshBasicMaterial, Shape, Vector2 } from "three";
import type { Design, FloorUse } from "../domain/index.ts";

/** DESIGN §3 use colours (`--use-*`), for 3D fills and legend swatches only. */
export const USE_COLOURS: Record<FloorUse, number> = {
  retail: 0xe2b65c,
  parking: 0xa9afb2,
  hotel: 0xc9977a,
  residential: 0x9dbf9f,
  office: 0x8fadcb,
};

const FAILING_OPACITY = 0.3;

export function floorMeshes(design: Design): Mesh[] {
  const fade = design.feasible
    ? {}
    : { transparent: true, opacity: FAILING_OPACITY, depthWrite: false };
  return design.floors
    .filter((f) => f.level >= 0)
    .flatMap((f) =>
      f.footprint.map((ring) => {
        const shape = new Shape(ring.map(([x, y]) => new Vector2(x, y)));
        const geometry = new ExtrudeGeometry(shape, {
          depth: f.topM - f.baseM,
          bevelEnabled: false,
        });
        geometry.translate(0, 0, f.baseM);
        const mesh = new Mesh(
          geometry,
          new MeshBasicMaterial({ color: USE_COLOURS[f.use], ...fade }),
        );
        mesh.userData["use"] = f.use;
        // The cinematic build stacks floors one by one, by level (PK-67).
        mesh.userData["level"] = f.level;
        return mesh;
      }),
    );
}
