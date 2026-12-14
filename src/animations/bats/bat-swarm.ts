import { gsap } from "@/animations/gsap";

/**
 * The first-load bat swarm: a stream of bats swoops in from the left, wheels once around the
 * screen and leaves past the right edge, in about three seconds. Plain silhouettes only (no
 * emblem or logo). Canvas 2D, one frame loop on gsap.ticker (shared with Lenis), never touches
 * layout.
 *
 * Every bat follows the same path (FLIGHT_PATH, in viewport fractions), each in its own lane
 * beside it, so the stream reads as one flock going round. Bats swell as they pass the middle
 * of the flight, as if the swarm brushes past the camera. Depth sets size, lane width and
 * colour: far bats are small and paler (haze), near ones big, ink-dark, with a faint silver rim
 * so they still read against the dark page.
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
/** Launch window and flight time, in seconds: the whole swarm is over in ~3s. */
const LAUNCH = 0.8;
const FLIGHT_MIN = 1.9;
const FLIGHT_SPREAD = 0.35;

/**
 * The route, as points a smooth curve passes through (viewport fractions): in from beyond the
 * left edge, under, up the right side, back across the top, down the left (one full loop) and
 * out to the right.
 */
const FLIGHT_PATH: readonly Point[] = [
  [-0.3, 0.05],
  [0.12, 0.6],
  [0.46, 0.82],
  [0.82, 0.57],
  [0.73, 0.2],
  [0.44, 0.12],
  [0.18, 0.4],
  [0.36, 0.7],
  [0.75, 0.66],
  [1.35, 0.2],
];
const SAMPLES_PER_LEG = 24;

/** One coordinate of a Catmull-Rom curve between `p1` and `p2`. */
function spline(p0: number, p1: number, p2: number, p3: number, t: number) {
  return (
    0.5 *
    (2 * p1 +
      (p2 - p0) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
      (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
  );
}

/**
 * The route for this screen, looked up by distance flown (0 to 1) so the flock keeps an even
 * speed however far apart the points are. Returns the position and the direction of travel.
 */
function makeRoute(w: number, h: number) {
  const points: Point[] = [];
  const last = FLIGHT_PATH.length - 1;
  for (let i = 0; i < last; i++) {
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(
      (k) => FLIGHT_PATH[Math.min(last, Math.max(0, k))],
    );
    for (let j = 0; j < SAMPLES_PER_LEG; j++) {
      const t = j / SAMPLES_PER_LEG;
      points.push([
        spline(a[0], b[0], c[0], d[0], t) * w,
        spline(a[1], b[1], c[1], d[1], t) * h,
      ]);
    }
  }
  points.push([FLIGHT_PATH[last][0] * w, FLIGHT_PATH[last][1] * h]);

  const flown = [0];
  for (let i = 1; i < points.length; i++) {
    flown.push(
      flown[i - 1] +
        Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
    );
  }
  const total = flown[flown.length - 1];

  return (q: number): { at: Point; dir: Point } => {
    const distance = q * total;
    let low = 1;
    let high = flown.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (flown[mid] < distance) low = mid + 1;
      else high = mid;
    }
    const [from, to] = [points[low - 1], points[low]];
    const t = (distance - flown[low - 1]) / (flown[low] - flown[low - 1] || 1);
    const dir: Point = [to[0] - from[0], to[1] - from[1]];
    return { at: [from[0] + dir[0] * t, from[1] + dir[1] * t], dir };
  };
}

type Segment = { to: Point; via?: Point };
/** One wingbeat frame: the right half's outline, plus the joints the finger bones run between. */
type Pose = { half: Segment[]; wrist: Point; d4: Point; d5: Point };

/**
 * The right half's skeleton at rest, in a unit box about 2 wide (head up, x >= 0). The wing is
 * a real bat's: an arm from shoulder to wrist, then a hand of long fingers fanning from the
 * wrist, d3 forming the wing tip and d4, d5 splitting the membrane behind it.
 */
const SHOULDER: Point = [0.11, -0.1];
const WRIST: Point = [0.42, -0.21];
const D3: Point = [1, -0.04];
const D4: Point = [0.7, 0.21];
const D5: Point = [0.43, 0.29];
const KNEE: Point = [0.13, 0.25];
const HEAD: Point = [0, -0.17];

/** `p` rotated about `o` by `a` radians, positive = upwards for the right wing (y points down). */
function rotate(p: Point, o: Point, a: number): Point {
  const dx = p[0] - o[0];
  const dy = p[1] - o[1];
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [o[0] + dx * c + dy * s, o[1] - dx * s + dy * c];
}

/**
 * A curve control point for the chord a->b, pushed sideways by `k` of its length: positive
 * bows to the left of travel (up, for an edge running outwards), negative makes a scallop.
 */
function bow(a: Point, b: Point, k: number): Point {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  return [(a[0] + b[0]) / 2 + dy * k, (a[1] + b[1]) / 2 - dx * k];
}

/**
 * The bat at `phase` of its wingbeat (radians). The arm swings from the shoulder and the hand
 * from the wrist a beat later, so the wing bends at the wrist and the tips whip through the
 * widest arc. The hand half-folds on the upstroke (as bats do, to cut drag) and the span
 * narrows at the top and bottom of the stroke, where the wing tilts away from the viewer.
 */
function batPose(phase: number): Pose {
  const lift = Math.sin(phase);
  // The upstroke rises higher than the downstroke falls.
  const arm = lift * (lift > 0 ? 0.42 : 0.24);
  const hand = arm + 0.3 * Math.sin(phase - 0.9);
  const fold = 1 - 0.18 * Math.max(0, Math.cos(phase));
  const span = 1 - 0.14 * lift * lift;
  const wrist = rotate(WRIST, SHOULDER, arm);
  const narrow = (x: number, y: number): Point => [
    SHOULDER[0] + (x - SHOULDER[0]) * span,
    y,
  ];
  const finger = (p: Point): Point => {
    const q = rotate(p, WRIST, hand);
    return narrow(
      wrist[0] + (q[0] - WRIST[0]) * fold,
      wrist[1] + (q[1] - WRIST[1]) * fold,
    );
  };
  const w = narrow(wrist[0], wrist[1]);
  const d3 = finger(D3);
  const d4 = finger(D4);
  const d5 = finger(D5);
  return {
    wrist: w,
    d4,
    d5,
    half: [
      { via: [0.045, -0.2], to: [0.095, -0.33] }, // inner edge of the ear, splayed out
      { via: [0.14, -0.25], to: [0.115, -0.16] }, // back of the ear
      { via: [0.115, -0.12], to: SHOULDER },
      { via: bow(SHOULDER, w, 0.16), to: w }, // forearm
      { via: bow(w, d3, 0.06), to: d3 }, // hand, out to the wing tip
      // The membrane between the fingers: deep concave scallops, sharp at each finger tip.
      { via: bow(d3, d4, -0.5), to: d4 },
      { via: bow(d4, d5, -0.45), to: d5 },
      { via: bow(d5, KNEE, -0.3), to: KNEE },
      { via: [0.15, 0.31], to: [0.165, 0.39] }, // leg, down to the foot claw
      { to: [0.135, 0.36] },
      { via: [0.06, 0.3], to: [0, 0.31] }, // tail membrane: a shallow notch between the feet
    ],
  };
}

/** Traces the whole silhouette: the right wing head-to-tail, then the mirror back up. */
function traceBat(ctx: CanvasRenderingContext2D, { half }: Pose) {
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

/** The two finger bones behind the wing tip, both wings: only worth drawing on big bats. */
function traceBones(ctx: CanvasRenderingContext2D, { wrist, d4, d5 }: Pose) {
  ctx.beginPath();
  for (const tip of [d4, d5]) {
    const via = bow(wrist, tip, 0.05);
    for (const s of [1, -1]) {
      ctx.moveTo(s * wrist[0], wrist[1]);
      ctx.quadraticCurveTo(s * via[0], via[1], s * tip[0], tip[1]);
    }
  }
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
  // Narrow enough that the loop stays a loop.
  const laneWidth = Math.min(width, height) * 0.24;
  const route = makeRoute(width, height);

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
      // Mostly steady, with a little ease in and out.
      const q = 0.75 * p + 0.25 * p * p * (3 - 2 * p);
      const { at, dir } = route(q);
      const length = Math.hypot(dir[0], dir[1]) || 1;
      const swell = Math.sin(Math.PI * q); // 0 at the corners, 1 mid-flight
      // Lanes fan out mid-flight; near bats get wider lanes (parallax).
      const spread =
        bat.lane * laneWidth * (0.35 + 0.65 * swell) * (1.4 - bat.depth * 0.8);
      const sx = at[0] - (dir[1] / length) * spread;
      const sy =
        at[1] + (dir[0] / length) * spread + Math.sin(t * 9 + bat.phase) * 5 * unit;
      const scale = (bat.size * unit * (0.7 + 0.8 * swell)) / 2;
      if (
        sx + scale * 2 < 0 ||
        sx - scale * 2 > width ||
        sy + scale < 0 ||
        sy - scale > height
      ) {
        continue;
      }

      const haze = bat.depth;
      ctx!.globalAlpha = clamp01(p / 0.05) * clamp01((1 - p) / 0.05);
      ctx!.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * sx, dpr * sy);
      // Bank with the climb and dive. (The sine stays smooth when the flock turns back.)
      ctx!.rotate(
        0.6 * (dir[1] / length) + bat.roll + Math.sin(t * 5 + bat.phase) * 0.12,
      );

      const pose = batPose(bat.phase + t * Math.PI * 2 * bat.flapHz);
      traceBat(ctx!, pose);
      ctx!.fillStyle = mix(ink, steel, haze * 0.9);
      ctx!.fill();
      if (haze < 0.6) {
        ctx!.globalAlpha *= 0.32 * (1 - haze / 0.6);
        ctx!.strokeStyle = `rgb(${silver.join(",")})`;
        ctx!.lineWidth = 1.2 / scale;
        ctx!.stroke();
        // Finger bones, half as bright as the rim, once a bat is big enough to show them.
        if (scale > 40) {
          ctx!.globalAlpha *= 0.5;
          traceBones(ctx!, pose);
          ctx!.stroke();
        }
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
