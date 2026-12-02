import { gsap } from "@/animations/gsap";

/**
 * The first-load bat swarm: a stream of bats swoops in from the top-left corner, dives, and
 * sweeps out past the bottom-right corner in about a second. Plain silhouettes only (no emblem
 * or logo). Canvas 2D, one frame loop on gsap.ticker (shared with Lenis), never touches layout.
 *
 * Every bat follows the same curve (SWOOP, in viewport fractions), each in its own lane beside
 * it. The lanes fan out mid-flight so the stream fills the screen, and bats swell as they pass
 * the middle, as if the swarm brushes past the camera. Depth sets size, lane width and colour:
 * far bats are small and paler (haze), near ones big, ink-dark, with a faint silver rim so they
 * still read against the dark page.
 */

type Bat = {
  /** Sideways offset from the curve, -1 to 1. */
  lane: number;
  /** 0 = nearest the viewer, 1 = farthest. */
  depth: number;
  /** Width in CSS px at mid-depth, before the mid-flight swell. */
  size: number;
  /** Seconds after the swarm starts. */
  start: number;
  duration: number;
  flapHz: number;
  phase: number;
  roll: number;
};

type Rgb = [number, number, number];
type Point = [number, number];

const MAX_DPR = 2;
/** Launch window and flight time, in seconds: the whole swarm is over in ~1s. */
const LAUNCH = 0.3;
const FLIGHT_MIN = 0.55;
const FLIGHT_SPREAD = 0.2;

/**
 * The swoop as a cubic Bezier in viewport fractions: in from beyond the top-left corner, a
 * steep dive down the left side, a flattening sweep across, and out past the bottom-right.
 */
const SWOOP: readonly [Point, Point, Point, Point] = [
  [-0.15, -0.2],
  [0.12, 0.85],
  [0.55, 0.45],
  [1.2, 1.2],
];

function bezier(t: number, w: number, h: number): { at: Point; dir: Point } {
  const [p0, p1, p2, p3] = SWOOP;
  const u = 1 - t;
  const at = (i: 0 | 1) =>
    u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i];
  const slope = (i: 0 | 1) =>
    3 * u * u * (p1[i] - p0[i]) + 6 * u * t * (p2[i] - p1[i]) + 3 * t * t * (p3[i] - p2[i]);
  return { at: [at(0) * w, at(1) * h], dir: [slope(0) * w, slope(1) * h] };
}

type Segment = { to: [number, number]; via?: [number, number] };

/**
 * One wing's outline from the crown of the head to the tail, for x >= 0, in a unit box about
 * 2 wide. `lift` (-1 down, +1 up) raises the wing: the further out a point, the more it moves.
 */
function halfBat(lift: number): Segment[] {
  const up = (x: number, y: number, k: number): [number, number] => [x, y - k * lift];
  return [
    { to: [0.05, -0.29] }, // ear tip
    { to: [0.085, -0.13] },
    { to: [0.16, -0.12] }, // shoulder
    { via: up(0.38, -0.27, 0.25), to: up(0.58, -0.2, 0.32) }, // forearm to wrist
    { to: up(1, -0.3, 0.55) }, // wing tip
    // The trailing edge: three deep scallops between the finger bones.
    { via: up(0.9, 0.0, 0.48), to: up(0.8, 0.2, 0.44) },
    { via: up(0.66, 0.12, 0.34), to: up(0.52, 0.33, 0.28) },
    { via: up(0.38, 0.2, 0.16), to: up(0.22, 0.3, 0.08) },
    { to: [0.1, 0.25] },
    { to: [0, 0.38] }, // tail
  ];
}

const HEAD: [number, number] = [0, -0.15];

/** Traces the whole silhouette: the right wing head-to-tail, then the mirror back up. */
function traceBat(ctx: CanvasRenderingContext2D, lift: number) {
  const half = halfBat(lift);
  ctx.beginPath();
  ctx.moveTo(HEAD[0], HEAD[1]);
  for (const s of half) {
    if (s.via) ctx.quadraticCurveTo(s.via[0], s.via[1], s.to[0], s.to[1]);
    else ctx.lineTo(s.to[0], s.to[1]);
  }
  // Back along the left side: each segment reversed and mirrored.
  for (let i = half.length - 1; i >= 0; i--) {
    const from = i === 0 ? HEAD : half[i - 1].to;
    const via = half[i].via;
    if (via) ctx.quadraticCurveTo(-via[0], via[1], -from[0], from[1]);
    else ctx.lineTo(-from[0], from[1]);
  }
  ctx.closePath();
}

function readColor(name: string, fallback: Rgb): Rgb {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(raw)?.[1];
  if (!hex) return fallback;
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const mix = (a: Rgb, b: Rgb, t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function makeBats(count: number): Bat[] {
  return Array.from({ length: count }, () => {
    // A few giants brush right past the camera; the rest spread through the depth.
    const giant = Math.random() < 0.06;
    const depth = giant ? 0 : Math.random();
    return {
      // Biased towards the curve, so the stream has a dense core and ragged edges.
      lane: Math.sign(Math.random() - 0.5) * Math.pow(Math.random(), 1.4),
      depth,
      size: (giant ? 150 : 22 + Math.random() * 40) * (1.5 - depth),
      start: Math.random() * LAUNCH,
      duration: FLIGHT_MIN + Math.random() * FLIGHT_SPREAD,
      flapHz: 8 + Math.random() * 6,
      phase: Math.random() * Math.PI * 2,
      roll: (Math.random() - 0.5) * 0.5,
    };
  });
}

/** Plays the swarm on `canvas` once. Returns a stop function; `onDone` runs only when it ends. */
export function playBatSwarm(canvas: HTMLCanvasElement, onDone: () => void): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    onDone();
    return () => {};
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);

  const ink = readColor("--color-ink", [8, 9, 11]);
  const steel = readColor("--color-steel", [39, 43, 48]);
  const silver = readColor("--color-silver", [184, 189, 197]);

  // More bats on bigger screens, within a budget that stays smooth on phones.
  const count = Math.round(Math.min(220, Math.max(80, (width * height) / 6500)));
  // Far first, so nearer bats cover them.
  const bats = makeBats(count).sort((x, y) => y.depth - x.depth);
  const end = Math.max(...bats.map((b) => b.start + b.duration));
  // Sizes are tuned on a 900px-tall screen; scale them so phones get the same coverage.
  const unit = Math.min(width, height) / 900;
  const laneWidth = Math.min(width, height) * 0.45;

  const began = performance.now();
  let finished = false;

  const stop = () => {
    if (finished) return;
    finished = true;
    gsap.ticker.remove(frame);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  function frame() {
    const t = (performance.now() - began) / 1000;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, width, height);

    for (const bat of bats) {
      const p = (t - bat.start) / bat.duration;
      if (p <= 0 || p >= 1) continue;
      // Half linear, half smoothstep: it accelerates into the dive, then glides out.
      const q = 0.5 * p + 0.5 * p * p * (3 - 2 * p);
      const { at, dir } = bezier(q, width, height);
      const length = Math.hypot(dir[0], dir[1]) || 1;
      const swell = Math.sin(Math.PI * q); // 0 at the corners, 1 mid-flight
      // Lanes fan out mid-flight; near bats get wider lanes (parallax).
      const spread = bat.lane * laneWidth * (0.35 + 0.65 * swell) * (1.4 - bat.depth * 0.8);
      const sx = at[0] - (dir[1] / length) * spread;
      const sy =
        at[1] + (dir[0] / length) * spread + Math.sin(t * 9 + bat.phase) * 5 * unit;
      const scale = (bat.size * unit * (0.7 + 0.8 * swell)) / 2;
      if (sx + scale * 2 < 0 || sx - scale * 2 > width || sy + scale < 0 || sy - scale > height) {
        continue;
      }

      const haze = bat.depth;
      ctx!.globalAlpha = clamp01(p / 0.08) * clamp01((1 - p) / 0.08);
      ctx!.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * sx, dpr * sy);
      // Bank into the dive: tilt part of the way towards the direction of travel.
      ctx!.rotate(0.45 * Math.atan2(dir[1], dir[0]) + bat.roll + Math.sin(t * 5 + bat.phase) * 0.12);

      traceBat(ctx!, 0.75 * Math.sin(bat.phase + t * Math.PI * 2 * bat.flapHz));
      ctx!.fillStyle = mix(ink, steel, haze * 0.9);
      ctx!.fill();
      if (haze < 0.6) {
        ctx!.globalAlpha *= 0.32 * (1 - haze / 0.6);
        ctx!.strokeStyle = `rgb(${silver.join(",")})`;
        ctx!.lineWidth = 1.2 / scale;
        ctx!.stroke();
      }
    }
    ctx!.globalAlpha = 1;

    if (t > end) {
      stop();
      onDone();
    }
  }

  gsap.ticker.add(frame);
  // Stopping early (unmount) does not count as done, so a remount can play it again.
  return stop;
}
