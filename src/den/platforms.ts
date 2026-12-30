import * as THREE from "three";
import { Kit, place } from "./kit";
import { edgeDistance, ROAD_HALF, ROADS, STATIONS, type RoadPoint, type Station } from "./layout";
import type { Materials } from "./materials";
import { prepare } from "./materials";
import { textTexture } from "./text";

const THICK = 0.55;

/**
 * A block of road following the curve, from point `from` to point `to`. Its shading comes from the
 * whole road rather than from the block, so neighbouring blocks meet without a visible step.
 */
function slab(road: readonly RoadPoint[], from: number, to: number, left: number, right: number, top: number, bottom: number) {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const corners = [[left, top], [right, top], [right, bottom], [left, bottom]];
  const count = to - from + 1;
  // Top, right, underneath, left: each its own strip, so the edges between them stay sharp.
  for (let face = 0; face < 4; face++) {
    const first = position.length / 3;
    for (let i = from; i <= to; i++) {
      const p = road[i];
      const a = road[Math.max(0, i - 1)];
      const b = road[Math.min(road.length - 1, i + 1)];
      const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const fx = (b.x - a.x) / length;
      const fz = (b.z - a.z) / length;
      const slope = (b.y - a.y) / length;
      const size = Math.hypot(1, slope);
      const across: [number, number, number] = [fz, 0, -fx];
      const up: [number, number, number] = [(-fx * slope) / size, 1 / size, (-fz * slope) / size];
      const facing = face % 2 ? across : up;
      const sign = face === 0 || face === 1 ? 1 : -1;
      for (const [side, height] of [corners[face], corners[(face + 1) % 4]]) {
        position.push(p.x + across[0] * side, p.y + height, p.z + across[2] * side);
        normal.push(facing[0] * sign, facing[1] * sign, facing[2] * sign);
      }
    }
    for (let i = 0; i < count - 1; i++) {
      const o = first + i * 2;
      index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
  }
  // Closed ends, seen only while the blocks are in the air.
  for (const [i, end] of [[from, -1], [to, 1]]) {
    const first = position.length / 3;
    const p = road[i];
    const a = road[Math.max(0, i - 1)];
    const b = road[Math.min(road.length - 1, i + 1)];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    for (const [side, height] of corners) {
      position.push(p.x + ((b.z - a.z) / length) * side, p.y + height, p.z - ((b.x - a.x) / length) * side);
      normal.push(((b.x - a.x) / length) * end, 0, ((b.z - a.z) / length) * end);
    }
    if (end < 0) index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    else index.push(first, first + 2, first + 1, first, first + 3, first + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

function buildRoads(kit: Kit) {
  ROADS.forEach((road, r) => {
    const open = road.points.filter((p) => STATIONS.every((s) => Math.hypot(p.x - s.x, p.z - s.z) > s.radius - 0.9));
    const chunk = 3;
    for (let i = 0; i + 1 < open.length; i += chunk) {
      const end = Math.min(open.length - 1, i + chunk);
      const late = r * 0.12 + (i / open.length) * 1.6;
      kit.add(slab(open, i, end, -ROAD_HALF, ROAD_HALF, 0, -THICK), "asphalt", undefined, late);
      for (const side of [-1, 1]) {
        const edge = side * ROAD_HALF;
        const [a, b] = side < 0 ? [edge - 0.45, edge] : [edge, edge + 0.45];
        kit.add(slab(open, i, end, a, b, 0.42, -THICK - 0.35), "plate", undefined, late + 0.15);
        // A thin line of light under the lip of each kerb.
        const inner = side < 0 ? [edge - 0.02, edge + 0.05] : [edge - 0.05, edge + 0.02];
        kit.add(slab(open, i, end, inner[0], inner[1], 0.3, 0.22), r % 3 === 2 ? "red" : "cold", undefined, late + 0.3);
      }
      const middle = open[Math.floor((i + end) / 2)];
      if ((i / chunk) % 2 === 0) {
        kit.cylinder("concrete", 0.7, 1.1, 16, [middle.x, middle.y - 8.5, middle.z], [0, 0, 0], 10, late);
        kit.add(slab(open, i, i + 1, -ROAD_HALF * 0.75, ROAD_HALF * 0.75, -THICK, -THICK - 0.9), "concrete", undefined, late);
      }
      // Broken centre line.
      if ((i / chunk) % 2 === 1) kit.add(slab(open, i, Math.min(end, i + 2), -0.07, 0.07, 0.015, 0), "dim", undefined, late + 0.2);
    }
  });
}

const sector = (inner: number, outer: number, from: number, sweep: number, depth: number) => {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, from, from + sweep, false);
  shape.absarc(0, 0, inner, from + sweep, from, true);
  // Drawn flat, then laid down with its top at zero.
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: Math.max(4, Math.ceil(sweep * 16)) }).rotateX(Math.PI / 2);
};

function buildPlatform(kit: Kit, station: Station) {
  const { x, z, y, radius } = station;
  const at = (dy = 0) => place([x, y + dy, z]);
  const rings: [number, number, number][] = [[0.01, radius * 0.36, 8], [radius * 0.36 + 0.05, radius * 0.7, 12], [radius * 0.7 + 0.05, radius, 20]];
  for (const [inner, outer, parts] of rings) {
    const sweep = (Math.PI * 2) / parts;
    for (let i = 0; i < parts; i++) kit.add(sector(inner, outer, i * sweep, sweep, THICK), "floor", at());
  }
  // Steel inlays between the rings, and one lit groove.
  kit.add(sector(radius * 0.36 - 0.04, radius * 0.36 + 0.12, 0, Math.PI * 2 - 0.001, 0.1), "steel", at(0.012));
  kit.add(sector(radius * 0.7 - 0.02, radius * 0.7 + 0.06, 0, Math.PI * 2 - 0.001, 0.1), station.id === "arrival" ? "red" : "cold", at(0.014));

  const parts = Math.round(radius * 2.6);
  const sweep = (Math.PI * 2) / parts;
  for (let i = 0; i < parts; i++) {
    const angle = (i + 0.5) * sweep;
    const ex = x + Math.cos(angle) * (radius + 0.9);
    const ez = z + Math.sin(angle) * (radius + 0.9);
    // No kerb where a road comes in.
    if (edgeDistance(ex, ez) < 0.35) continue;
    kit.add(sector(radius, radius + 0.45, -(i + 1) * sweep, sweep, THICK + 0.9), "plate", at(0.42));
    kit.add(sector(radius - 0.05, radius + 0.02, -(i + 1) * sweep, sweep, 0.08), "cold", at(0.3));
  }
}

/** A big stencilled number on the floor, as in the site's own section numbers. */
function floorNumber(station: Station, index: number) {
  const texture = textTexture([{ text: String(index + 1).padStart(2, "0"), size: 470, font: "display", color: "#c9d2dc" }], 512, 512, { align: "center", padding: 26 });
  const material = prepare(new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5).rotateX(-Math.PI / 2), material);
  mesh.position.set(station.x, station.y + 0.02, station.z);
  mesh.rotation.y = station.angle + Math.PI;
  mesh.translateZ(station.id === "arrival" ? 11 : 6.5);
  return mesh;
}

/** Roads and platforms: everything the car drives on. */
export function createPlatforms(materials: Materials) {
  const group = new THREE.Group();
  const roads = new Kit(materials, undefined, 0.7);
  buildRoads(roads);
  group.add(roads.build());

  STATIONS.forEach((station, i) => {
    const kit = new Kit(materials, undefined, i ? 0.4 + i * 0.16 : 0, 1.5);
    buildPlatform(kit, station);
    group.add(kit.build());
  });
  const marks = new THREE.Group();
  STATIONS.forEach((station, i) => marks.add(floorNumber(station, i)));
  group.add(marks);
  return { group, marks };
}
