// T048: the selected design's floors as 3D massings coloured by use (DESIGN §10).
import { MeshBasicMaterial } from "three";
import { describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS, RULESETS, evaluate, type Vec2 } from "../domain/index.ts";
import { USE_COLOURS, floorMeshes } from "../map/massing.ts";

const SQUARE_80: Vec2[] = [
  [-40, -40],
  [40, -40],
  [40, 40],
  [-40, 40],
];

describe("floorMeshes", () => {
  const r = evaluate({
    plotLocal: SQUARE_80,
    frontageEdge: 3,
    roadWidthM: 30,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
  });
  if (r.status !== "ok") throw new Error("expected ok");
  const design = r.designs[1];

  it("builds one prism per above-ground floor ring, from its base to its top, in its use colour", () => {
    const meshes = floorMeshes(design);
    const above = design.floors.filter((f) => f.level >= 0);
    expect(meshes).toHaveLength(above.reduce((n, f) => n + f.footprint.length, 0));
    meshes.forEach((m) => {
      m.geometry.computeBoundingBox();
      const box = m.geometry.boundingBox;
      const floor = above.find((f) => Math.abs((box?.min.z ?? NaN) - f.baseM) < 1e-4); // float32 vertex buffers
      expect(floor).toBeDefined();
      expect(box?.max.z).toBeCloseTo(floor?.topM ?? NaN, 4);
      expect(m.userData["use"]).toBe(floor?.use);
      expect(m.material).toBeInstanceOf(MeshBasicMaterial);
      expect((m.material as MeshBasicMaterial).color.getHex()).toBe(
        USE_COLOURS[floor?.use ?? "retail"],
      );
    });
  });

  it("draws a feasible design solid", () => {
    expect(design.feasible).toBe(true);
    for (const m of floorMeshes(design)) {
      expect((m.material as MeshBasicMaterial).transparent).toBe(false);
    }
  });

  it("draws a failing design faded, so it never reads as a valid building (review I6)", () => {
    const failing = { ...design, feasible: false, failReason: "Needs 140 parking spaces." };
    for (const m of floorMeshes(failing)) {
      const mat = m.material as MeshBasicMaterial;
      expect(mat.transparent).toBe(true);
      expect(mat.opacity).toBeLessThan(0.5);
    }
  });

  it("draws nothing for a design with no floors", () => {
    expect(floorMeshes({ ...design, floors: [] })).toEqual([]);
  });
});

describe("disposeTree", () => {
  it("frees the floor edge lines as well as the floor meshes", async () => {
    const { Group, Mesh, BufferGeometry, LineSegments, LineBasicMaterial } = await import("three");
    const { disposeTree } = await import("../map/threeLayer.ts");
    const lineGeo = new BufferGeometry();
    const lineMat = new LineBasicMaterial();
    const meshGeo = new BufferGeometry();
    const meshMat = new MeshBasicMaterial();
    const mesh = new Mesh(meshGeo, meshMat);
    mesh.add(new LineSegments(lineGeo, lineMat));
    const root = new Group();
    root.add(mesh);
    const freed: string[] = [];
    lineGeo.addEventListener("dispose", () => freed.push("line geometry"));
    lineMat.addEventListener("dispose", () => freed.push("line material"));
    meshGeo.addEventListener("dispose", () => freed.push("mesh geometry"));
    disposeTree(root);
    expect(freed).toEqual(
      expect.arrayContaining(["mesh geometry", "line geometry", "line material"]),
    );
  });
});
