import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { MaterialName, Materials } from "./materials";
import { InkMaterial, inkFrom, prepare } from "./materials";

/**
 * Collects still things and merges them, one mesh per material. Every piece keeps its own pivot and
 * arrival time, so a station of a few hundred parts is a handful of draw calls and can still fly
 * together piece by piece (see `materials.ts`).
 */
export class Kit {
  private readonly buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private readonly prepared = new Map<THREE.Material, THREE.Material>();

  constructor(
    private readonly materials: Materials,
    /** Places the kit's own axes in the world. */
    readonly base = new THREE.Matrix4(),
    /** When its pieces start landing, in seconds from the start of the assembly. */
    private readonly start = 0,
    private readonly spread = 1.6,
  ) {}

  /** Adds a shape. `at` is in the kit's axes; the piece turns around its own middle as it lands. */
  add(geometry: THREE.BufferGeometry, material: MaterialName | THREE.Material, at = new THREE.Matrix4(), delay?: number) {
    const target = typeof material === "string" ? this.materials.pieces[material] : this.forPieces(material);
    // Light is stored per vertex, so big plain faces need some in the middle too.
    const shape = clean(geometry.index ? geometry : mergeVertices(geometry), needsUv(target));
    shape.applyMatrix4(new THREE.Matrix4().multiplyMatrices(this.base, at));
    shape.computeBoundingBox();
    const pivot = shape.boundingBox!.getCenter(new THREE.Vector3());
    const land = this.start + (delay ?? hash(pivot) * this.spread);
    const count = shape.getAttribute("position").count;
    const piece = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) piece.set([pivot.x, pivot.y, pivot.z, land], i * 4);
    shape.setAttribute("aPiece", new THREE.BufferAttribute(piece, 4));
    const list = this.buckets.get(target);
    if (list) list.push(shape);
    else this.buckets.set(target, [shape]);
    return this;
  }

  box(material: MaterialName, size: [number, number, number], position: [number, number, number], rotation: [number, number, number] = [0, 0, 0], delay?: number) {
    return this.add(new THREE.BoxGeometry(...size), material, place(position, rotation), delay);
  }

  cylinder(material: MaterialName, top: number, bottom: number, height: number, position: [number, number, number], rotation: [number, number, number] = [0, 0, 0], sides = 24, delay?: number) {
    return this.add(new THREE.CylinderGeometry(top, bottom, height, sides), material, place(position, rotation), delay);
  }

  /** Adds a loaded model as one piece. */
  model(object: THREE.Object3D, at: THREE.Matrix4, delay?: number) {
    object.updateWorldMatrix(true, true);
    const pivot = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(this.base, at));
    const land = delay ?? hash(pivot) * this.spread;
    object.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const material = Array.isArray(node.material) ? node.material[0] : node.material;
      this.add(node.geometry, material, new THREE.Matrix4().multiplyMatrices(at, node.matrixWorld), land);
    });
    return this;
  }

  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [material, shapes] of this.buckets) {
      const geometry = mergeGeometries(shapes);
      shapes.forEach((shape) => shape.dispose());
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData.shades = material instanceof InkMaterial;
      // Found models are small and heavy: `world.ts` leaves them out when they are far away.
      mesh.userData.small = material instanceof InkMaterial && Boolean(material.look.map);
      // Pieces fly in from far outside their resting box; `world.ts` turns culling on once they land.
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    this.buckets.clear();
    return group;
  }

  private forPieces(material: THREE.Material) {
    const known = this.prepared.get(material);
    if (known) return known;
    if (Object.values(this.materials.pieces).includes(material)) return material;
    const copy =
      material instanceof InkMaterial ? new InkMaterial({ ...material.look, pieces: true })
      : material instanceof THREE.MeshBasicMaterial ? prepare(material.clone(), { pieces: true })
      : inkFrom(material, { pieces: true });
    this.prepared.set(material, copy);
    return copy;
  }
}

export function place(position: [number, number, number], rotation: [number, number, number] = [0, 0, 0], scale: number | [number, number, number] = 1) {
  const size = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    size,
  );
}

const hash = (p: THREE.Vector3) => {
  const n = Math.sin(p.x * 12.9898 + p.y * 78.233 + p.z * 37.719) * 43758.5453;
  return n - Math.floor(n);
};

const needsUv = (material: THREE.Material) =>
  material instanceof InkMaterial ? Boolean(material.look.map) : material instanceof THREE.MeshBasicMaterial && Boolean(material.map);

/** Same attributes in the same format for every shape, or they cannot be merged. */
function clean(source: THREE.BufferGeometry, uv: boolean) {
  const from = source;
  const shape = new THREE.BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ...(uv ? [["uv", 2]] : [])] as [string, number][]) {
    const attribute = from.getAttribute(name);
    const values = new Float32Array(from.getAttribute("position").count * size);
    if (attribute) {
      // Compressed models store small integers; reading through the getters gives real numbers.
      for (let i = 0; i < attribute.count; i++) {
        values[i * size] = attribute.getX(i);
        values[i * size + 1] = attribute.getY(i);
        if (size === 3) values[i * size + 2] = attribute.getZ(i);
      }
    }
    shape.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  const count = from.getAttribute("position").count;
  const index = from.index ? Array.from({ length: from.index.count }, (_, i) => from.index!.getX(i)) : Array.from({ length: count }, (_, i) => i);
  shape.setIndex(index);
  return shape;
}
