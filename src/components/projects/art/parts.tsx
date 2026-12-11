import type { CSSProperties, ReactNode } from "react";

/** Shared pieces of the case-study artworks. The motion classes live in globals.css. */

type MoveProps = {
  /** How the piece arrives (`.art-<kind>`). */
  kind:
    "pop" | "slide" | "fade" | "wipe" | "stamp" | "press" | "beam" | "pan-l" | "pan-r";
  /** Seconds after load. Every artwork has settled within five. */
  delay: number;
  /** Where a "slide" starts from, in viewBox units. */
  from?: readonly [x: number, y: number];
  children: ReactNode;
};

/**
 * One animated group. Keep SVG `transform` attributes on a parent or child, never here: the CSS
 * transform of the animation would replace them.
 */
export function Move({ kind, delay, from, children }: MoveProps) {
  const style = {
    "--d": `${delay}s`,
    "--dx": `${from?.[0] ?? 0}px`,
    "--dy": `${from?.[1] ?? 0}px`,
  } as CSSProperties;

  return (
    <g className={`art-${kind}`} style={style}>
      {children}
    </g>
  );
}

/** The print under every artwork: a wash of the accent and a halftone screen from one corner. */
export function Backdrop({ id }: { id: string }) {
  return (
    <>
      <defs>
        <pattern id={`${id}-dots`} width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="1.8" fill="var(--accent)" />
          <circle cx="12" cy="12" r="1.8" fill="var(--accent)" />
        </pattern>
        <linearGradient id={`${id}-fade`} x1="1" y1="1" x2="0.2" y2="0.2">
          <stop offset="0" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-wash`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.2" />
          <stop offset="0.75" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}-mask`}>
          <rect width="560" height="480" fill={`url(#${id}-fade)`} />
        </mask>
      </defs>
      <rect width="560" height="480" fill="var(--color-charcoal)" />
      <rect width="560" height="480" fill={`url(#${id}-wash)`} />
      <rect
        width="560"
        height="480"
        fill={`url(#${id}-dots)`}
        mask={`url(#${id}-mask)`}
        opacity="0.55"
      />
    </>
  );
}

/** A tilted label with a hard offset shadow, centred on (x, y). */
export function Sticker({
  x,
  y,
  width,
  tilt = 0,
  children,
}: {
  x: number;
  y: number;
  width: number;
  tilt?: number;
  children: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <rect x={-width / 2 + 6} y={-18} width={width} height="48" fill="var(--accent)" />
      <rect
        x={-width / 2}
        y={-24}
        width={width}
        height="48"
        fill="var(--color-ink)"
        stroke="var(--color-bone)"
        strokeWidth="3"
      />
      <text
        textAnchor="middle"
        y="8"
        fontSize="23"
        fontWeight="700"
        fill="var(--color-bone)"
      >
        {children}
      </text>
    </g>
  );
}
