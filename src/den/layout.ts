/**
 * Where everything in the Den is, and where the car may go. No three.js here: just numbers.
 *
 * A hub in the middle, eight stations on a ring, and four roads joining the two. The drivable area
 * is a distance field (roads and platforms, minus the exhibits), so staying on the road is one
 * lookup and needs no physics engine.
 */

export type StationId =
  | "arrival"
  | "solace"
  | "recaster"
  | "lexium"
  | "cursus"
  | "records"
  | "tools"
  | "ledge"
  | "signal";

export type Station = {
  id: StationId;
  name: string;
  /** Short line under the name, on signs and the map. */
  about: string;
  x: number;
  z: number;
  y: number;
  /** Direction the exhibit lies in, away from the hub. Local +z points this way. */
  angle: number;
  radius: number;
};

export const RING_RADIUS = 66;
export const ROAD_HALF = 5;
const PLATFORM = 15;

const RING: readonly [StationId, string, string, number][] = [
  ["solace", "SOLACE", "AI wellness platform", 1],
  ["recaster", "Recaster", "Offline file converter", 3.4],
  ["lexium", "Lexium", "Legal services marketplace", 1.2],
  ["cursus", "Cursus", "Team workspace", -1.4],
  ["records", "Record room", "Experience and Theme Studio", 0.6],
  ["tools", "Tool wall", "How I build", 3.2],
  ["ledge", "The ledge", "Why I build", 5],
  ["signal", "Signal lamp", "Contact", 3],
];

export const STATIONS: readonly Station[] = [
  { id: "arrival", name: "Arrival", about: "About and CV", x: 0, z: 0, y: 0, angle: Math.PI / 4, radius: 19 },
  ...RING.map(([id, name, about, y], i) => {
    const angle = (i / RING.length) * Math.PI * 2;
    return {
      id,
      name,
      about,
      x: Math.sin(angle) * RING_RADIUS,
      z: Math.cos(angle) * RING_RADIUS,
      y,
      angle,
      radius: PLATFORM,
    };
  }),
];

export const stationById = (id: StationId) => STATIONS.find((s) => s.id === id)!;

/** A point given in a station's own axes (x sideways, z outward), in world x/z. */
export function toWorld(station: Station, x: number, z: number): [number, number] {
  const sin = Math.sin(station.angle);
  const cos = Math.cos(station.angle);
  return [station.x + x * cos + z * sin, station.z - x * sin + z * cos];
}

export type RoadPoint = { x: number; z: number; y: number };
export type Road = { from: StationId; to: StationId; points: readonly RoadPoint[] };

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Height along a road: level across both platforms, easing between them. */
function climb(a: Station, b: Station, travelled: number, length: number) {
  const start = a.radius - 2;
  const end = length - b.radius + 2;
  const t = Math.min(1, Math.max(0, (travelled - start) / (end - start)));
  return a.y + (b.y - a.y) * smooth(t);
}

const STEP = 1.5;

function ringRoad(a: Station, b: Station): Road {
  let sweep = b.angle - a.angle;
  if (sweep < 0) sweep += Math.PI * 2;
  const length = sweep * RING_RADIUS;
  const count = Math.round(length / STEP);
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const angle = a.angle + sweep * t;
    return {
      x: Math.sin(angle) * RING_RADIUS,
      z: Math.cos(angle) * RING_RADIUS,
      y: climb(a, b, t * length, length),
    };
  });
  return { from: a.id, to: b.id, points };
}

/** A gentle S from the hub, so the drive out is not a straight line. */
function spokeRoad(hub: Station, b: Station): Road {
  const length = RING_RADIUS;
  const count = Math.round(length / STEP);
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const sway = Math.sin(t * Math.PI * 2) * 5 * Math.sin(t * Math.PI);
    const out = t * length;
    return {
      x: Math.sin(b.angle) * out + Math.cos(b.angle) * sway,
      z: Math.cos(b.angle) * out - Math.sin(b.angle) * sway,
      y: climb(hub, b, out, length),
    };
  });
  return { from: hub.id, to: b.id, points };
}

const [HUB, ...OUTER] = STATIONS;

export const ROADS: readonly Road[] = [
  ...OUTER.map((station, i) => ringRoad(station, OUTER[(i + 1) % OUTER.length])),
  ...OUTER.filter((_, i) => i % 2 === 0).map((station) => spokeRoad(HUB, station)),
];

/** Solid things the car must go round: circles in world x/z. */
export type Block = { x: number; z: number; r: number };

const block = (id: StationId, x: number, z: number, r: number): Block => {
  const [wx, wz] = toWorld(stationById(id), x, z);
  return { x: wx, z: wz, r };
};

/** The outer part of a station holds the exhibit; a row of circles walls it off. */
const exhibit = (id: StationId): Block[] =>
  [-12, -8, -4, 0, 4, 8, 12].map((x) => block(id, x, 10.2 - Math.abs(x) * 0.12, 3.4));

export const BLOCKS: readonly Block[] = [
  ...OUTER.flatMap((station) => exhibit(station.id)),
  // The name sign and the desk on the hub.
  ...[-6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6].map((x) => block("arrival", x, 14.7, 1.6)),
  // The desk to one side of it.
  block("arrival", 15.6, 0.5, 2.6),
];

type Sample = RoadPoint & { nx: number; nz: number };
const CELL = 8;
const cells = new Map<string, Sample[]>();
for (const road of ROADS) {
  road.points.forEach((p, i) => {
    const q = road.points[Math.min(i + 1, road.points.length - 1)];
    const o = road.points[Math.max(i - 1, 0)];
    const length = Math.hypot(q.x - o.x, q.z - o.z) || 1;
    const sample = { ...p, nx: (q.z - o.z) / length, nz: -(q.x - o.x) / length };
    const key = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
    const list = cells.get(key);
    if (list) list.push(sample);
    else cells.set(key, [sample]);
  });
}

function nearestSample(x: number, z: number): { sample: Sample; distance: number } | null {
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  let best: Sample | null = null;
  let bestSq = Infinity;
  for (let i = cx - 1; i <= cx + 1; i++) {
    for (let j = cz - 1; j <= cz + 1; j++) {
      for (const s of cells.get(`${i},${j}`) ?? []) {
        const sq = (s.x - x) ** 2 + (s.z - z) ** 2;
        if (sq < bestSq) {
          bestSq = sq;
          best = s;
        }
      }
    }
  }
  if (!best) return null;
  // Distance to the line through the sample, not to the dot, so the edge is not scalloped.
  const across = Math.abs((x - best.x) * best.nx + (z - best.z) * best.nz);
  return { sample: best, distance: Math.sqrt(bestSq) > STEP * 1.5 ? Math.sqrt(bestSq) : across };
}

/** How far a point is outside the drivable area; negative inside. */
export function edgeDistance(x: number, z: number): number {
  let d = Infinity;
  for (const s of STATIONS) d = Math.min(d, Math.hypot(x - s.x, z - s.z) - s.radius);
  const near = nearestSample(x, z);
  if (near) d = Math.min(d, near.distance - ROAD_HALF);
  for (const b of BLOCKS) d = Math.max(d, b.r - Math.hypot(x - b.x, z - b.z));
  return d;
}

/** Height of the surface under a point (the nearest surface when it is off the edge). */
export function groundHeight(x: number, z: number): number {
  for (const s of STATIONS) {
    // Two metres in from the rim the road takes over; both agree there.
    if (Math.hypot(x - s.x, z - s.z) < s.radius - 2) return s.y;
  }
  const near = nearestSample(x, z);
  if (near && near.distance < ROAD_HALF + 3) return near.sample.y;
  let best = STATIONS[0];
  let bestD = Infinity;
  for (const s of STATIONS) {
    const d = Math.hypot(x - s.x, z - s.z) - s.radius;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best.y;
}

/** The station whose platform a point is on, if any. */
export function stationAt(x: number, z: number): Station | null {
  return STATIONS.find((s) => Math.hypot(x - s.x, z - s.z) < s.radius) ?? null;
}

/** Where the car stops at a station, and the way it faces: side on, so the exhibit fills the view. */
export function parkingSpot(station: Station): { x: number; z: number; heading: number } {
  // On the hub, facing the road to the first project.
  if (station.id === "arrival") return { x: 0, z: 0, heading: 0 };
  const [x, z] = toWorld(station, 0, 0.5);
  return { x, z, heading: station.angle + Math.PI / 2 };
}

/** Road points from anywhere to a station, by the shortest way through the roads. */
export function routeTo(x: number, z: number, target: StationId): RoadPoint[] {
  const start = STATIONS.reduce((a, b) =>
    Math.hypot(x - a.x, z - a.z) - a.radius <= Math.hypot(x - b.x, z - b.z) - b.radius ? a : b,
  );
  const length = (road: Road) => road.points.length;
  const cost = new Map<StationId, number>([[start.id, 0]]);
  const via = new Map<StationId, { road: Road; from: StationId }>();
  const open = new Set<StationId>([start.id]);
  while (open.size) {
    const here = [...open].reduce((a, b) => (cost.get(a)! <= cost.get(b)! ? a : b));
    open.delete(here);
    if (here === target) break;
    for (const road of ROADS) {
      const next = road.from === here ? road.to : road.to === here ? road.from : null;
      if (!next) continue;
      const total = cost.get(here)! + length(road);
      if (total >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, total);
      via.set(next, { road, from: here });
      open.add(next);
    }
  }
  const route: RoadPoint[] = [];
  for (let at = target; at !== start.id; ) {
    const step = via.get(at);
    if (!step) break;
    route.unshift(...(step.road.to === at ? step.road.points : [...step.road.points].reverse()));
    at = step.from;
  }
  // Between two stations the car may already be part of the way along.
  let nearest = 0;
  let best = Infinity;
  route.forEach((p, i) => {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) {
      best = d;
      nearest = i;
    }
  });
  return route.slice(nearest);
}
