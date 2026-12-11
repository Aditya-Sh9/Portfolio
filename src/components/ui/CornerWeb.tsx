/** A quarter web spun from the top-right corner of its box: spokes plus sagging rings. */
const SPOKES = [90, 106, 123, 141, 158, 180];
const RINGS = [62, 118, 182, 254, 332];
const SIZE = 400;

function at(radius: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return `${(SIZE + radius * Math.cos(a)).toFixed(1)} ${(radius * Math.sin(a)).toFixed(1)}`;
}

const SPOKE_PATH = SPOKES.map((d) => `M${SIZE} 0 L${at(SIZE, d)}`).join(" ");
const RING_PATH = RINGS.map((r) =>
  SPOKES.slice(1).reduce(
    (path, d, i) => `${path} Q${at(r * 0.86, (SPOKES[i] + d) / 2)} ${at(r, d)}`,
    `M${at(r, SPOKES[0])}`,
  ),
).join(" ");

/** The thin web motif. Decorative and static; flip it with transforms for other corners. */
export default function CornerWeb({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      className={className}
    >
      <path d={`${SPOKE_PATH} ${RING_PATH}`} />
    </svg>
  );
}
