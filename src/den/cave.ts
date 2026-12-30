import * as THREE from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { BLOCKS, edgeDistance, STATIONS, stationById, toWorld } from "./layout";
import { effect, glowMaterial, PALETTE, uniforms, type Materials } from "./materials";

export const WATER_LEVEL = -11;
const CEILING = 38;
/** The way in: a shaft in the roof, straight above the hub. */
export const SHAFT = { radius: 10, top: 120 } as const;

const perlin = new ImprovedNoise();
const noise = (x: number, y: number, z: number) => perlin.noise(x, y, z);

/** Sharp-crested noise, like broken rock. */
function ridges(x: number, y: number, z: number, octaves = 4) {
  let sum = 0;
  let size = 1;
  let scale = 1;
  for (let i = 0; i < octaves; i++) {
    sum += (1 - Math.abs(noise(x * scale, y * scale, z * scale)) * 2) * size;
    size *= 0.5;
    scale *= 2.1;
  }
  return sum;
}

/** Repeatable random numbers, so the cave is the same on every visit. */
export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function grid(columns: number, rows: number, at: (u: number, v: number, out: THREE.Vector3) => void, closed = true) {
  const position = new Float32Array((columns + 1) * (rows + 1) * 3);
  const index: number[] = [];
  const point = new THREE.Vector3();
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      at(closed && i === columns ? 0 : i / columns, j / rows, point);
      point.toArray(position, (j * (columns + 1) + i) * 3);
      if (i < columns && j < rows) {
        const a = j * (columns + 1) + i;
        const b = a + columns + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.setAttribute("aInk", new THREE.BufferAttribute(new Float32Array((columns + 1) * (rows + 1)), 1));
  if (closed) {
    // One smooth seam where the wall meets itself.
    const normal = geometry.getAttribute("normal");
    for (let j = 0; j <= rows; j++) {
      const a = j * (columns + 1);
      const n = new THREE.Vector3().fromBufferAttribute(normal, a).add(new THREE.Vector3().fromBufferAttribute(normal, a + columns)).normalize();
      normal.setXYZ(a, n.x, n.y, n.z);
      normal.setXYZ(a + columns, n.x, n.y, n.z);
    }
    // How far each point lies behind its neighbours, for its size: that is where the ink runs.
    const at = geometry.getAttribute("position");
    const ink = geometry.getAttribute("aInk");
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    const mean = new THREE.Vector3();
    for (let j = 1; j < rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const here = j * (columns + 1) + i;
        const row = j * (columns + 1);
        p.fromBufferAttribute(at, here);
        let size = 0;
        mean.set(0, 0, 0);
        for (const n of [row + ((i + 1) % columns), row + ((i - 1 + columns) % columns), here + columns + 1, here - columns - 1]) {
          q.fromBufferAttribute(at, n);
          size += q.distanceTo(p);
          mean.add(q);
        }
        ink.setX(here, (mean.multiplyScalar(0.25).sub(p).dot(q.fromBufferAttribute(normal, here)) / (size || 1)) * 11);
      }
    }
    // Spread a little, or single points show up as black diamonds.
    for (let pass = 0; pass < 2; pass++) {
      const old = Float32Array.from(ink.array);
      for (let j = 1; j < rows; j++) {
        const row = j * (columns + 1);
        for (let i = 0; i <= columns; i++) {
          ink.setX(row + i, old[row + i] * 0.4 + (old[row + ((i + 1) % columns)] + old[row + ((i - 1 + columns) % columns)] + old[row + i + columns + 1] + old[row + i - columns - 1]) * 0.15);
        }
      }
    }
  }
  return geometry;
}

/** Tunnels leading away in the dark, between the stations: angle, half width, height. */
const MOUTHS = [[0.39, 9, 17], [1.96, 12, 21], [3.53, 8, 14], [4.32, 11, 24], [5.89, 9, 16]] as const;

/** Walls, roof and shaft in one skin, seen from inside. */
function shell(detail: number) {
  return grid(Math.round(340 * detail), Math.round(130 * detail), (u, v, p) => {
    const angle = u * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let radius: number;
    let y: number;
    if (v < 0.5) {
      const t = v / 0.5;
      y = -18 + t * 34;
      radius = 101 + Math.sin(t * 2.2) * 5;
    } else if (v < 0.92) {
      const t = (v - 0.5) / 0.42;
      y = 16 + Math.sin(t * Math.PI * 0.5) * (CEILING - 16);
      radius = SHAFT.radius + (105 - SHAFT.radius) * Math.cos(t * Math.PI * 0.5) ** 0.8;
    } else {
      const t = (v - 0.92) / 0.08;
      y = CEILING + t * (SHAFT.top - CEILING);
      radius = SHAFT.radius;
    }
    const x = sin * radius;
    const z = cos * radius;
    const rough = Math.min(1, (radius - SHAFT.radius) / 25 + 0.16);
    // Curtains of stone: deep upright folds that lean and wander, broken by a few shelves.
    const lean = noise(x * 0.012, y * 0.03, z * 0.012) * 14;
    const folds = ridges((x + lean) * 0.022, y * 0.007, (z - lean) * 0.022, 3) * 8.5;
    const grain = ridges(x * 0.09, y * 0.035, z * 0.09, 2) * 1.7;
    const level = y * 0.11 + noise(x * 0.02, 0, z * 0.02) * 2.4;
    const shelf = (level - Math.floor(level)) ** 3 * 3.4;
    let push = (folds + grain + shelf - 7) * rough;
    if (v < 0.75) {
      for (const [at, half, tall] of MOUTHS) {
        const across = Math.atan2(Math.sin(angle - at), Math.cos(angle - at)) * radius + noise(y * 0.12, at, 0) * 4;
        const d = Math.hypot(across / half, Math.max(0, y + 11) / tall);
        push -= 34 * (1 - THREE.MathUtils.smoothstep(d, 0.86, 1.06));
      }
    }
    p.set(x - sin * push, y - (v > 0.5 && v < 0.92 ? push * ((v - 0.5) / 0.42) * 0.9 : 0), z - cos * push);
  });
}

/** A rock pillar: wide at both ends, waisted in the middle, fluted by water. */
function pillar(x: number, z: number, radius: number, bottom: number, top: number) {
  const height = top - bottom;
  return grid(44, 34, (u, v, p) => {
    const angle = -u * Math.PI * 2;
    const y = bottom + v * height;
    const flare = 0.8 + Math.pow(Math.abs(v - 0.45) * 1.9, 2.4) * 2.1;
    const wx = x + Math.cos(angle) * radius;
    const wz = z + Math.sin(angle) * radius;
    const flutes = ridges(wx * 0.24, y * 0.03, wz * 0.24, 3) * radius * 0.26;
    const shelf = ((y * 0.17 + noise(x, y * 0.05, z) * 2 + 40) % 1) ** 3 * radius * 0.2;
    const r = radius * flare + flutes + shelf - radius * 0.24;
    p.set(x + Math.cos(angle) * r, y, z + Math.sin(angle) * r);
  });
}

/** The rock a platform stands on. */
function pedestal(x: number, z: number, y: number, radius: number) {
  return grid(72, 14, (u, v, p) => {
    const angle = -u * Math.PI * 2;
    const height = y - 0.9 - (1 - v) * (y - 0.9 - WATER_LEVEL + 4);
    const shape = radius * (0.72 + 0.28 * Math.pow(v, 2.2) + 0.2 * (1 - v) * (1 - v)) + 0.4;
    const wx = x + Math.cos(angle) * radius;
    const wz = z + Math.sin(angle) * radius;
    const rough = ridges(wx * 0.11, height * 0.12, wz * 0.11, 4) * 2.4 * (1 - v * 0.82) - 1.5 * (1 - v);
    p.set(x + Math.cos(angle) * (shape + rough), height, z + Math.sin(angle) * (shape + rough));
  });
}

/** One rock about two metres across, with a few big faces. */
function boulder(seed: number) {
  const shape = new THREE.IcosahedronGeometry(1, 2);
  const at = shape.getAttribute("position");
  const p = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i);
    const push = 0.86 + noise(p.x * 1.3 + seed, p.y * 1.3, p.z * 1.3) * 0.62 + noise(p.x * 3 + seed, p.y * 3, p.z * 3) * 0.16;
    p.multiplyScalar(push);
    // Cut like quarried stone: the sides are pressed toward a box.
    p.set(Math.sign(p.x) * Math.min(Math.abs(p.x), 0.78), Math.min(p.y, 0.8), Math.sign(p.z) * Math.min(Math.abs(p.z), 0.78));
    at.setXYZ(i, p.x, p.y, p.z);
  }
  shape.deleteAttribute("uv");
  const whole = mergeVertices(shape.deleteAttribute("normal"));
  whole.computeVertexNormals();
  whole.setAttribute("aInk", new THREE.BufferAttribute(new Float32Array(whole.getAttribute("position").count), 1));
  return whole;
}

export type Pillar = { x: number; z: number; r: number };

/** Rock pillars wherever the roads leave room; the camera steers round these too. */
export const PILLARS: readonly Pillar[] = (() => {
  const random = seeded(71);
  const found: Pillar[] = [];
  for (let tries = 0; tries < 900 && found.length < 17; tries++) {
    const angle = random() * Math.PI * 2;
    const distance = 28 + random() * 62;
    const r = 2.6 + random() * 3;
    const x = Math.sin(angle) * distance;
    const z = Math.cos(angle) * distance;
    if (edgeDistance(x, z) < r * 1.35 + 2.2) continue;
    if (BLOCKS.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + r + 7)) continue;
    if (found.some((p) => Math.hypot(p.x - x, p.z - z) < 17)) continue;
    found.push({ x, z, r });
  }
  return found;
})();

/** Ways the camera takes on the way in; nothing may hang there. */
const FLIGHT = [[0, 0], [19, 12], [30, -8], [18, -28], [-12, -24], [-13, -10]] as const;

/** A spike of rock: wide where it grows, a few flat faces, a little bent. `down` hangs from the roof. */
function spike(x: number, z: number, from: number, to: number, radius: number, seed: number) {
  const sides = 10;
  const rows = 9;
  return grid(sides, rows, (u, v, p) => {
    const a = (from > to ? 1 : -1) * u * Math.PI * 2;
    // Flares where it meets the rock, then narrows in uneven steps.
    const r = radius * (Math.pow(1 - v, 1.25) * 0.8 + Math.pow(1 - v, 7) * 1.5) * (1 + noise(Math.cos(a) * 1.5 + seed, v * 4, Math.sin(a) * 1.5) * 0.6) + 0.03;
    const bend = noise(seed, v * 1.6, 3) * radius * 0.7 * v;
    p.set(x + Math.cos(a) * r + bend, from + (to - from) * v, z + Math.sin(a) * r + bend * 0.6);
  });
}

/** Stalactites in clusters low enough to be seen from the road, and stalagmites standing in the water. */
function spikes(roof: (x: number, z: number) => number) {
  const random = seeded(19);
  const shapes: THREE.BufferGeometry[] = [];
  for (let cluster = 0; cluster < 62; cluster++) {
    const angle = random() * Math.PI * 2;
    const distance = 20 + Math.sqrt(random()) * 70;
    for (let i = 0; i < 4; i++) {
      const x = Math.sin(angle) * distance + (random() - 0.5) * 9 * Math.min(1, i);
      const z = Math.cos(angle) * distance + (random() - 0.5) * 9 * Math.min(1, i);
      const top = roof(x, z);
      const overRoad = edgeDistance(x, z) < 7;
      // The first of a cluster is the big one.
      const length = (i ? 5 + random() * 8 : 13 + random() * 15);
      const tip = Math.max(overRoad ? 17 : 6, top - length);
      if (top - tip < 3 || FLIGHT.some(([fx, fz]) => Math.hypot(fx - x, fz - z) < 8)) continue;
      shapes.push(spike(x, z, top + 4, tip, 0.8 + (top - tip) * (0.1 + random() * 0.05), random() * 50));
    }
  }
  for (let i = 0; i < 150; i++) {
    const angle = random() * Math.PI * 2;
    const distance = 24 + Math.sqrt(random()) * 66;
    const x = Math.sin(angle) * distance;
    const z = Math.cos(angle) * distance;
    const tall = 5 + random() ** 1.6 * 17;
    const radius = 1 + tall * 0.14;
    if (edgeDistance(x, z) < radius * 1.7 + 1.2 || BLOCKS.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + radius + 3)) continue;
    shapes.push(spike(x, z, WATER_LEVEL - 2, WATER_LEVEL + tall, radius, random() * 50));
  }
  return mergeGeometries(shapes)!;
}

/** Black water. What shows is the glints: rows of short white strokes that slide and break. */
function water() {
  const material = effect(
    new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uHaze: uniforms.uHaze },
      vertexShader: `varying vec3 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uTime; uniform vec3 uHaze; varying vec3 vAt;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main() { vec2 p = vAt.xz; float far = length(cameraPosition - vAt);
          float a = n(p * vec2(0.1, 0.5) + vec2(uTime * 0.05, uTime * 0.07)) * n(p * vec2(0.3, 1.2) - vec2(uTime * 0.08, 0.0));
          float glint = step(0.5, a) * step(far, 130.0);
          vec3 c = mix(vec3(0.004, 0.007, 0.012), vec3(0.05, 0.085, 0.13), glint);
          gl_FragColor = vec4(mix(c, uHaze, 0.9 * (1.0 - exp(-max(0.0, far - 14.0) * 0.016))), 1.0); }`,
    }),
    "vec4(0.5, 1.0, 0.5, 0.3)",
  );
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(112, 48).rotateX(-Math.PI / 2), material);
  mesh.position.y = WATER_LEVEL;
  return mesh;
}

/** Falling water: long streaks sliding down a curved sheet, fading at every edge. */
function waterfall(x: number, z: number, top: number, width: number, facing: number) {
  const height = top - WATER_LEVEL;
  const material = effect(new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uTint: { value: new THREE.Color("#9fc3dd") } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; uniform float uTime;
      void main() { vUv = uv; vec3 p = position; float fall = 1.0 - uv.y;
        p.z += fall * fall * 3.2 + sin(uv.x * 19.0 + uTime * 2.0 + fall * 9.0) * 0.12 * fall;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uTint;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main() { float fall = pow(1.0 - vUv.y, 0.7);
        float a = n(vec2(vUv.x * 26.0, fall * 5.0 - uTime * 1.5)) * 0.6 + n(vec2(vUv.x * 70.0, fall * 9.0 - uTime * 2.6)) * 0.4;
        a *= smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x) * smoothstep(0.0, 0.1, 1.0 - vUv.y);
        gl_FragColor = vec4(uTint * (0.1 * smoothstep(0.1, 0.4, a) + step(0.5, a) * 0.3), 1.0); }`,
  }));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 24, 24), material);
  mesh.position.set(x, WATER_LEVEL + height / 2, z);
  mesh.rotation.y = facing;
  return mesh;
}

/** A soft round smudge, used for mist and dust. */
export function softDot() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.35)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/** Slow points: mist on the water, dust in the air. They drift in the vertex shader. */
function drift(points: Float32Array, size: number, color: string, opacity: number, sway: number, dot: THREE.Texture) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(points, 3));
  const material = effect(new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uDot: { value: dot }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uSize: { value: size }, uSway: { value: sway } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime, uSize, uSway; varying float vFade;
      void main() { vec3 p = position; float s = position.x * 1.7 + position.z;
        p += vec3(sin(uTime * 0.13 + s), sin(uTime * 0.17 + s * 1.3) * 0.35, cos(uTime * 0.11 + s * 0.7)) * uSway;
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        vFade = smoothstep(1.0, 9.0, -v.z) * (0.6 + 0.4 * sin(uTime * 0.4 + s * 3.0));
        gl_Position = projectionMatrix * v; gl_PointSize = min(uSize * projectionMatrix[1][1] / -v.z, 700.0); }`,
    fragmentShader: `uniform sampler2D uDot; uniform vec3 uColor; uniform float uOpacity; varying float vFade;
      void main() { gl_FragColor = vec4(uColor * texture2D(uDot, gl_PointCoord).a * uOpacity * vFade, 1.0); }`,
  }));
  const mesh = new THREE.Points(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** A visible shaft of light: a cone that is bright at its core and gone at its edges. */
export function lightCone(color: string, strength: number, topRadius: number, bottomRadius: number, length: number) {
  const geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, length, 40, 1, true).translate(0, -length / 2, 0);
  const material = effect(new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uTime: uniforms.uTime },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main() { vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vV = -normalize(v.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength, uTime; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main() { float core = abs(dot(normalize(vN), normalize(vV)));
        // Soft at its edges and gone before it lands.
        float a = smoothstep(0.0, 0.9, core);
        float along = vUv.y * vUv.y;
        gl_FragColor = vec4(uColor * a * along * uStrength, 1.0); }`,
  }));
  return new THREE.Mesh(geometry, material);
}

/** Plain bat silhouettes, flapping in the vertex shader and circling in loose rings. */
function bats(count: number) {
  const outline = [[0, 0.12], [0.16, 0.2], [0.5, 0.42], [1.05, 0.2], [0.78, 0.05], [0.7, -0.16], [0.46, -0.04], [0.32, -0.22], [0, -0.3]];
  const position: number[] = [];
  for (const side of [1, -1]) {
    for (let i = 1; i < outline.length - 1; i++) {
      for (const [x, z] of [outline[0], outline[i], outline[i + 1]]) position.push(x * side, 0, -z);
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  const random = seeded(5);
  const flight = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) flight.set([12 + random() * 62, 15 + random() * 24, random() * 6.28, 0.1 + random() * 0.16], i * 4);
  geometry.setAttribute("aFlight", new THREE.InstancedBufferAttribute(flight, 4));
  geometry.instanceCount = count;
  const material = effect(new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime },
    side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aFlight; uniform float uTime; varying float vDepth;
      void main() { float a = aFlight.z + uTime * aFlight.w; float r = aFlight.x + sin(a * 2.3 + aFlight.z) * 7.0;
        vec3 c = vec3(cos(a) * r, aFlight.y + sin(a * 3.1 + aFlight.z * 5.0) * 4.0, sin(a) * r);
        float flap = sin(uTime * (13.0 + aFlight.w * 24.0) + aFlight.z * 9.0);
        vec3 p = position * 0.85; p.y += abs(position.x) * flap * 0.62;
        float s = sin(-a), k = cos(-a); p = vec3(p.x * k - p.z * s, p.y, p.x * s + p.z * k);
        vec4 v = modelViewMatrix * vec4(c + p, 1.0); vDepth = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying float vDepth; void main() { gl_FragColor = vec4(vec3(0.001), 1.0); }`,
  }), "vec4(0.5, 1.0, 0.5, 0.95)");
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Works out the light on every point of the rock: the moon, and the stations' lamps. */
export function lightRock(group: THREE.Object3D, lamps: readonly { at: THREE.Vector4; color: THREE.Color }[]) {
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const from = new THREE.Vector3();
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !node.geometry.hasAttribute("aInk")) return;
    const position = node.geometry.getAttribute("position");
    const normal = node.geometry.getAttribute("normal");
    const rock = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      n.fromBufferAttribute(normal, i);
      const out = Math.hypot(p.x, p.z) || 1;
      // From above and always from the same side as one looks at the wall, so every fold has a lit flank
      // and a dark one, wherever one stands.
      from.set(p.z / out, 0.75, -p.x / out).normalize();
      const flank = Math.max(0, n.dot(from));
      const height = 1 - 0.62 * THREE.MathUtils.smoothstep(p.y, 10, 36);
      let tone = (0.12 + flank * 0.85 + 0.12 * Math.max(0, n.y)) * height;
      // Nothing comes back out of the tunnels.
      if (out > 109) tone *= 1 - THREE.MathUtils.smoothstep(out, 109, 118);
      let r = 0;
      let g = 0;
      let b = 0;
      if (out < 112) {
        for (const { at, color } of lamps) {
          from.set(at.x - p.x, at.y - p.y, at.z - p.z);
          const d = from.length();
          const near = 1 - d / (at.w * 1.25);
          if (near <= 0) continue;
          const f = Math.max(0, (n.dot(from) / d) * 0.75 + 0.25) * near;
          r += color.r * f;
          g += color.g * f;
          b += color.b * f;
        }
      }
      rock.set([r, g, b, tone], i * 4);
    }
    node.geometry.setAttribute("aRock", new THREE.BufferAttribute(rock, 4));
  });
}

export type CaveOptions = { bats: number; dust: number; mist: number };

/** Everything that was there before anyone moved in. */
export function createCave(materials: Materials, options: CaveOptions) {
  const group = new THREE.Group();

  const wall = shell(1);
  const skin = materials.plain.rock;
  const walls = new THREE.Mesh(wall, skin);
  // Drawn last of all solid things: most of it is hidden, and what is hidden then costs nothing.
  walls.renderOrder = 3;
  group.add(walls);

  // Look up from the floor to find the roof above a point. A coarse copy of the walls is enough.
  const raycaster = new THREE.Raycaster();
  const coarse = new THREE.Mesh(shell(0.35), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const up = new THREE.Vector3(0, 1, 0);
  const roofOver = (x: number, z: number) => {
    raycaster.set(new THREE.Vector3(x, 12, z), up);
    return raycaster.intersectObject(coarse)[0]?.point.y ?? CEILING;
  };

  const standing = mergeGeometries([
    ...PILLARS.map((p) => pillar(p.x, p.z, p.r, WATER_LEVEL - 3, roofOver(p.x, p.z) + 5)),
    ...STATIONS.map((s) => pedestal(s.x, s.z, s.y, s.radius)),
  ])!;
  const stone = new THREE.Mesh(standing, skin);
  const hanging = new THREE.Mesh(spikes(roofOver), skin);
  stone.userData.shades = hanging.userData.shades = true;
  stone.renderOrder = hanging.renderOrder = 2;
  group.add(stone, hanging);

  // Boulders where people come close: behind the exhibits, and along the feet of the platforms.
  const random = seeded(33);
  const boulders: THREE.BufferGeometry[] = [];
  const put = (x: number, y: number, z: number, turn: number, size: [number, number, number]) =>
    boulders.push(boulder(random() * 90).scale(...size).rotateY(turn).translate(x, y, z));
  for (const station of STATIONS) {
    if (station.id === "arrival") continue;
    const open = station.id === "ledge";
    for (const side of open ? [-1, 1] : [-1.25, -0.6, 0, 0.6, 1.25]) {
      const [x, z] = toWorld(station, side * (open ? 15 : 11), 18.4 - Math.abs(side) * 2.4);
      put(x, station.y - 0.5, z, station.angle + (random() - 0.5) * 0.5, [4.2 + random() * 1.6, 4 + random() * 3.4, 3]);
    }
    for (let i = 0; i < 9; i++) {
      const angle = station.angle + (random() - 0.5) * 4.4;
      const size = 1.1 + random() * 1.3;
      const reach = station.radius + 0.8 + size * 1.2 + random();
      const x = station.x + Math.sin(angle) * reach;
      const z = station.z + Math.cos(angle) * reach;
      if (edgeDistance(x, z) < size * 1.2 + 0.6) continue;
      put(x, station.y - 1.1 - random(), z, random() * 6.3, [size, size * (0.8 + random() * 0.6), size]);
    }
  }
  const loose = new THREE.Mesh(mergeGeometries(boulders)!, skin);
  loose.userData.shades = true;
  loose.renderOrder = 2;
  group.add(loose);

  group.add(water());
  const ledge = stationById("ledge");
  const [fx, fz] = toWorld(ledge, 0, 24);
  group.add(waterfall(fx, fz, 33, 17, ledge.angle + Math.PI));
  for (const [angle, width] of [[0.42, 5], [2.75, 6.5]]) {
    group.add(waterfall(Math.sin(angle) * 91, Math.cos(angle) * 91, 27, width, angle + Math.PI));
  }

  const dot = softDot();
  const mist = new Float32Array(options.mist * 3);
  for (let i = 0; i < options.mist; i++) {
    const near = i % 4 === 0;
    const angle = random() * 6.283;
    const r = near ? random() * 12 : 14 + random() * 78;
    mist.set([(near ? fx : 0) + Math.sin(angle) * r, WATER_LEVEL + 0.5 + random() * (near ? 8 : 4), (near ? fz : 0) + Math.cos(angle) * r], i * 3);
  }
  const dust = new Float32Array(options.dust * 3);
  for (let i = 0; i < options.dust; i++) {
    const angle = random() * 6.283;
    const r = Math.sqrt(random()) * 84;
    dust.set([Math.sin(angle) * r, random() * 26 - 3, Math.cos(angle) * r], i * 3);
  }
  group.add(drift(mist, 11500, "#6f8ba3", 0.018, 3, dot), drift(dust, 48, "#b9cfe2", 0.42, 1.6, dot));

  const moon = lightCone(PALETTE.moon, 0.17, SHAFT.radius * 0.8, SHAFT.radius * 1.9, 78);
  moon.position.y = 76;
  group.add(moon, bats(options.bats));
  // The night sky, seen up the shaft.
  const sky = new THREE.Mesh(new THREE.CircleGeometry(SHAFT.radius * 1.3, 32).rotateX(Math.PI / 2), glowMaterial(PALETTE.moon, 0.9));
  sky.position.y = SHAFT.top - 3;
  group.add(sky);

  // Rings of light down the shaft: something to fall past.
  const rings: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const y = SHAFT.top - 10 - i * 7.6;
    for (let k = 0; k < 6; k++) {
      if (random() < 0.24) continue;
      rings.push(new THREE.TorusGeometry(SHAFT.radius * 0.8, 0.07, 6, 14, 0.8).rotateX(Math.PI / 2).rotateY((k / 6) * 6.283 + i * 0.4).translate(0, y, 0));
    }
  }
  group.add(new THREE.Mesh(mergeGeometries(rings)!, glowMaterial(PALETTE.cold, 2.4)));

  coarse.geometry.dispose();
  coarse.material.dispose();
  return { group, dispose: () => dot.dispose() };
}

