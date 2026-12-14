"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/animations/gsap";

/** The four stars, in a 100-unit ball. */
const STARS = [
  [39, 38],
  [63, 41],
  [37, 62],
  [60, 63],
];

function star(cx: number, cy: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 4.2 : 9.5;
    const a = (i * Math.PI) / 5;
    return `${(cx + r * Math.sin(a)).toFixed(1)},${(cy - r * Math.cos(a)).toFixed(1)}`;
  }).join(" ");
}

/** One lap of the section, as shares of its width and height. It starts and ends at home. */
const LAP: readonly (readonly [number, number])[] = [
  [0.72, 0.1],
  [0.95, 0.42],
  [0.86, 0.9],
  [0.45, 0.82],
  [0.08, 0.92],
  [0.04, 0.45],
  [0.2, 0.08],
];
/** Seconds resting beside the heading, and seconds for a lap. */
const REST = 1.8;
const FLIGHT = 2.6;
/** How far behind the ball each ghost of the trail runs, as a share of the lap. */
const GHOSTS = Array.from({ length: 12 }, (_, i) => (i + 1) * 0.0045);

type Point = { x: number; y: number };

/** A smooth closed curve through `points` (Catmull-Rom); `u` runs 0 to 1 around it. */
function along(points: Point[], u: number): Point {
  const n = points.length;
  const at = (((u % 1) + 1) % 1) * n;
  const i = Math.floor(at);
  const t = at - i;
  const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((k) => points[(k + n) % n]);
  const blend = (p0: number, p1: number, p2: number, p3: number) =>
    0.5 *
    (2 * p1 +
      (p2 - p0) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
      (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  return { x: blend(a.x, b.x, c.x, d.x), y: blend(a.y, b.y, c.y, d.y) };
}

/**
 * A small four-star ball that rests beside the heading, then whooshes a lap of the section with
 * a short trail and comes back. It runs only while the section is on screen, never takes a
 * click, and with reduced motion just sits in its place.
 */
export default function FlyingBall() {
  const homeRef = useRef<HTMLSpanElement>(null);
  const ballRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const home = homeRef.current;
      const ball = ballRef.current;
      const section = home?.closest("section");
      if (!home || !ball || !section) return;
      const ghosts = gsap.utils.toArray<HTMLElement>("[data-ghost]", home);
      const ease = gsap.parseEase("power2.inOut");

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        let clock = 0;
        let flying = false;
        let path: Point[] = [];

        /** Measured at each take-off, as offsets from the resting place. */
        const chart = () => {
          const box = section.getBoundingClientRect();
          const from = home.getBoundingClientRect();
          const half = from.width / 2;
          path = [
            { x: 0, y: 0 },
            ...LAP.map(([x, y]) => ({
              x: box.left + box.width * x - (from.left + half),
              y: box.top + box.height * y - (from.top + half),
            })),
          ];
        };

        const tick = (_time: number, deltaMs: number) => {
          clock = (clock + Math.min(deltaMs, 64) / 1000) % (REST + FLIGHT);
          if (clock < REST) {
            flying = false;
            const bob = Math.sin((clock / REST) * Math.PI * 2) * 5;
            ball.style.transform = `translate3d(0, ${bob}px, 0)`;
            for (const ghost of ghosts) ghost.style.opacity = "0";
            return;
          }
          if (!flying) {
            flying = true;
            chart();
          }
          const share = (clock - REST) / FLIGHT;
          const u = ease(share);
          const here = along(path, u);
          // Bigger as it swings past the front, and fastest mid-lap, where the trail shows.
          const size = 1 + 0.45 * Math.sin(u * Math.PI);
          const speed = Math.sin(share * Math.PI);
          ball.style.transform = `translate3d(${here.x}px, ${here.y}px, 0) scale(${size}) rotate(${u * 720}deg)`;
          ghosts.forEach((ghost, i) => {
            const behind = along(path, ease(Math.max(0, share - GHOSTS[i])));
            ghost.style.transform = `translate3d(${behind.x}px, ${behind.y}px, 0) scale(${size * (1 - i * 0.065)})`;
            ghost.style.opacity = String(speed * 0.3 * (1 - i / GHOSTS.length));
          });
        };

        let running = false;
        const observer = new IntersectionObserver(([entry]) => {
          if (entry.isIntersecting === running) return;
          running = entry.isIntersecting;
          if (running) gsap.ticker.add(tick);
          else gsap.ticker.remove(tick);
        });
        observer.observe(section);

        return () => {
          observer.disconnect();
          gsap.ticker.remove(tick);
          ball.style.transform = "";
          for (const ghost of ghosts) ghost.style.opacity = "0";
        };
      });
      return () => mm.revert();
    },
    { scope: homeRef },
  );

  return (
    <span
      ref={homeRef}
      aria-hidden
      className="pointer-events-none relative ml-4 inline-block size-8 align-middle md:size-11"
    >
      {GHOSTS.map((lag) => (
        <span
          key={lag}
          data-ghost=""
          className="absolute inset-0 rounded-full bg-hero-amber opacity-0 blur-[3px]"
        />
      ))}
      <span
        ref={ballRef}
        className="absolute inset-0 rounded-full shadow-[0_0_18px_color-mix(in_srgb,var(--color-hero-amber)_45%,transparent)]"
      >
        <svg viewBox="0 0 100 100" className="block size-full">
          <defs>
            <radialGradient id="ball-glass" cx="0.42" cy="0.32" r="0.72">
              <stop offset="0.35" style={{ stopColor: "var(--color-hero-amber)" }} />
              <stop
                offset="1"
                style={{
                  stopColor:
                    "color-mix(in srgb, var(--color-hero-red) 50%, var(--color-hero-amber))",
                }}
              />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="50" fill="url(#ball-glass)" />
          {STARS.map(([x, y]) => (
            <polygon key={`${x},${y}`} points={star(x, y)} className="fill-hero-red" />
          ))}
          <ellipse cx="38" cy="18" rx="15" ry="8" className="fill-bone" opacity="0.6" />
        </svg>
      </span>
    </span>
  );
}
