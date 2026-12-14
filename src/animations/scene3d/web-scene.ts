/**
 * The hero's corner web in three.js: the same threads as the flat SVG, hung in depth, on
 * springs. The pointer drags nearby knots toward itself (a fast flick plucks harder), the
 * ripple travels along the threads, and the whole web leans a few degrees after the pointer.
 *
 * Plain TypeScript with no React, like the particle field: the component decides when it
 * exists and when it runs. Loaded on demand, so three.js stays out of the first download.
 */
import {
  Color,
  Group,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type InterleavedBufferAttribute,
} from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { WEB_RINGS, WEB_SAG, WEB_SIZE, WEB_SPOKES, webPoint } from "@/lib/web-shape";

export type WebSceneOptions = {
  /** Thread colour at rest and when it is pulled. Any CSS colour string. */
  thread: string;
  lit: string;
  /** The graphics context was taken away; the caller should fall back to the flat web. */
  onLost: () => void;
};

export type WebScene = {
  /** `size` is the canvas box, `web` the side of the square the web spans in its top-right. */
  resize(width: number, height: number, web: number): void;
  /** Pointer position in canvas pixels, or null when it has left. */
  point(x: number | null, y?: number): void;
  tick(deltaMs: number): void;
  destroy(): void;
};

const FOV = 35;
const MAX_DPR = 2;
const LINE_WIDTH = 1.1;
const OPACITY = 0.3;
/** How far the middle of the web hangs back, in web units. */
const DISH = 55;
/** Pointer reach and pull, in web units. */
const REACH = 170;
const PULL = 4.5;
const PLUCK = 0.16;
const SPRING = 0.022;
const COUPLING = 0.09;
const DAMPING = 0.93;
const LEAN = 0.16;
const SWAY = 5;
const RING_STEPS = 10;
const STEP_MS = 1000 / 60;

/** Knot radii along every spoke: the hub, each ring, then the tip. Hub and tips are pinned. */
const RADII = [0, ...WEB_RINGS, WEB_SIZE];
const COLS = RADII.length;
const ROWS = WEB_SPOKES.length;

export function createWebScene(
  host: HTMLElement,
  { thread, lit, onLost }: WebSceneOptions,
): WebScene | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  host.appendChild(canvas);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_DPR));
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 1, 5000);
  const group = new Group();
  scene.add(group);

  const knots = ROWS * COLS;
  // Rest positions are relative to the hub, y up, in web units.
  const rest = new Float32Array(knots * 3);
  const offset = new Float32Array(knots * 3);
  const velocity = new Float32Array(knots * 3);
  const dish = (r: number) => -DISH * Math.sin((Math.PI * r) / WEB_SIZE);
  WEB_SPOKES.forEach((deg, s) => {
    RADII.forEach((r, k) => {
      const [x, y] = webPoint(r, deg);
      rest.set([x - WEB_SIZE, -y, dish(r)], (s * COLS + k) * 3);
    });
  });

  const segments = ROWS * (COLS - 1) + WEB_RINGS.length * (ROWS - 1) * RING_STEPS;
  const positions = new Float32Array(segments * 6);
  const colors = new Float32Array(segments * 6);
  const geometry = new LineSegmentsGeometry();
  geometry.setPositions(positions);
  geometry.setColors(colors);
  const material = new LineMaterial({
    linewidth: LINE_WIDTH,
    vertexColors: true,
    transparent: true,
    opacity: OPACITY,
    depthWrite: false,
  });
  const lines = new LineSegments2(geometry, material);
  lines.frustumCulled = false;
  group.add(lines);

  // Written into the geometry's own buffers each frame, so nothing is allocated while running.
  const startAttr = geometry.getAttribute("instanceStart") as InterleavedBufferAttribute;
  const colorAttr = geometry.getAttribute(
    "instanceColorStart",
  ) as InterleavedBufferAttribute;
  const positionData = startAttr.data.array as Float32Array;
  const colorData = colorAttr.data.array as Float32Array;

  const dim = new Color(thread);
  const bright = new Color(lit);

  let width = 0;
  let height = 0;
  let scale = 1;
  let clock = 0;
  let accumulator = 0;
  let pointer: { x: number; y: number } | null = null;
  let speed = { x: 0, y: 0 };
  let leanX = 0;
  let leanY = 0;

  /** Current position of a knot, including the idle sway, into `out`. */
  const knot = (s: number, k: number, out: number[]) => {
    const i = (s * COLS + k) * 3;
    const free = Math.sin((Math.PI * RADII[k]) / WEB_SIZE);
    const sway = Math.sin(clock * 0.0011 + s * 0.9 + k * 0.6) * SWAY * free;
    out[0] = rest[i] + offset[i];
    out[1] = rest[i + 1] + offset[i + 1];
    out[2] = rest[i + 2] + offset[i + 2] + sway;
    // Fourth value: how disturbed the knot is, 0 to 1, for the colour.
    out[3] = Math.min(1, Math.hypot(offset[i], offset[i + 1], offset[i + 2]) / 28);
  };

  let cursor = 0;
  const put = (p: number[]) => {
    positionData[cursor] = p[0] * scale;
    positionData[cursor + 1] = p[1] * scale;
    positionData[cursor + 2] = p[2] * scale;
    colorData[cursor] = dim.r + (bright.r - dim.r) * p[3];
    colorData[cursor + 1] = dim.g + (bright.g - dim.g) * p[3];
    colorData[cursor + 2] = dim.b + (bright.b - dim.b) * p[3];
    cursor += 3;
  };

  const a = [0, 0, 0, 0];
  const b = [0, 0, 0, 0];
  let from = [0, 0, 0, 0];
  let to = [0, 0, 0, 0];

  const build = () => {
    cursor = 0;
    for (let s = 0; s < ROWS; s++) {
      for (let k = 0; k < COLS - 1; k++) {
        knot(s, k, a);
        knot(s, k + 1, b);
        put(a);
        put(b);
      }
    }
    for (let k = 1; k <= WEB_RINGS.length; k++) {
      for (let s = 0; s < ROWS - 1; s++) {
        knot(s, k, a);
        knot(s + 1, k, b);
        // Control point of the sagging thread, carried along by its two knots.
        const [mx, my] = webPoint(
          RADII[k] * WEB_SAG,
          (WEB_SPOKES[s] + WEB_SPOKES[s + 1]) / 2,
        );
        const carry = (axis: number, restMid: number, i: number, j: number) =>
          restMid + (a[axis] - rest[i + axis] + b[axis] - rest[j + axis]) / 2;
        const i = (s * COLS + k) * 3;
        const j = ((s + 1) * COLS + k) * 3;
        const cx = carry(0, mx - WEB_SIZE, i, j);
        const cy = carry(1, -my, i, j);
        const cz = carry(2, dish(RADII[k] * WEB_SAG), i, j);
        from[0] = a[0];
        from[1] = a[1];
        from[2] = a[2];
        from[3] = a[3];
        for (let step = 1; step <= RING_STEPS; step++) {
          const t = step / RING_STEPS;
          const u = 1 - t;
          to[0] = u * u * a[0] + 2 * u * t * cx + t * t * b[0];
          to[1] = u * u * a[1] + 2 * u * t * cy + t * t * b[1];
          to[2] = u * u * a[2] + 2 * u * t * cz + t * t * b[2];
          to[3] = u * a[3] + t * b[3];
          put(from);
          put(to);
          [from, to] = [to, from];
        }
      }
    }
    startAttr.data.needsUpdate = true;
    colorAttr.data.needsUpdate = true;
  };

  /** One fixed physics step, so the springs behave the same at 60 and 144Hz. */
  const step = () => {
    let px = 0;
    let py = 0;
    if (pointer) {
      px = (pointer.x - width) / scale;
      py = -pointer.y / scale;
    }
    for (let s = 0; s < ROWS; s++) {
      for (let k = 1; k < COLS - 1; k++) {
        const i = (s * COLS + k) * 3;
        let near = 0;
        let dx = 0;
        let dy = 0;
        if (pointer) {
          dx = px - rest[i];
          dy = py - rest[i + 1];
          const d = Math.hypot(dx, dy);
          if (d < REACH) near = (1 - d / REACH) ** 2;
        }
        for (let axis = 0; axis < 3; axis++) {
          const n = i + axis;
          // Neighbours along the spoke and across the ring pass the movement on.
          const inner = offset[n - 3];
          const outer = offset[n + 3];
          const left = s > 0 ? offset[n - COLS * 3] : offset[n];
          const right = s < ROWS - 1 ? offset[n + COLS * 3] : offset[n];
          let force =
            ((inner + outer + left + right) / 4 - offset[n]) * COUPLING -
            offset[n] * SPRING;
          if (near > 0) {
            // Toward the pointer in the plane, and out toward the viewer.
            const target = axis === 0 ? dx * 0.85 : axis === 1 ? dy * 0.85 : 160;
            force += (target - offset[n]) * near * PULL * SPRING * 2;
            if (axis === 0) force += speed.x * near * PLUCK;
            if (axis === 1) force += speed.y * near * PLUCK;
          }
          velocity[n] = (velocity[n] + force) * DAMPING;
        }
      }
    }
    for (let n = 0; n < offset.length; n++) offset[n] += velocity[n];
    speed = { x: speed.x * 0.6, y: speed.y * 0.6 };

    const targetX = pointer ? (pointer.y / height - 0.3) * LEAN : 0;
    const targetY = pointer ? (pointer.x / width - 0.7) * LEAN : 0;
    const clamp = (v: number) => Math.max(-LEAN, Math.min(LEAN, v));
    leanX += (clamp(targetX) - leanX) * 0.05;
    leanY += (clamp(targetY) - leanY) * 0.05;
  };

  const draw = () => {
    build();
    group.rotation.set(leanX, leanY, 0);
    renderer.render(scene, camera);
  };

  const handleLost = (event: Event) => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", handleLost);

  return {
    resize(nextWidth, nextHeight, web) {
      width = nextWidth;
      height = nextHeight;
      scale = web / WEB_SIZE;
      renderer.setSize(width, height, false);
      // One world unit is one CSS pixel on the z = 0 plane.
      camera.aspect = width / height;
      camera.position.z = height / 2 / Math.tan((FOV * Math.PI) / 360);
      camera.updateProjectionMatrix();
      group.position.set(width / 2, height / 2, 0);
      material.resolution.set(width, height);
      draw();
    },
    point(x, y = 0) {
      if (x === null) {
        pointer = null;
        return;
      }
      const inside = x > -REACH && y < height + REACH;
      if (pointer && inside) {
        const limit = (v: number) => Math.max(-40, Math.min(40, v));
        speed = {
          x: limit((x - pointer.x) / scale),
          y: limit((pointer.y - y) / scale),
        };
      }
      pointer = { x, y };
    },
    tick(deltaMs) {
      // A stalled tab must not replay seconds of physics at once.
      accumulator = Math.min(accumulator + deltaMs, STEP_MS * 4);
      while (accumulator >= STEP_MS) {
        accumulator -= STEP_MS;
        clock += STEP_MS;
        step();
      }
      draw();
    },
    destroy() {
      canvas.removeEventListener("webglcontextlost", handleLost);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
