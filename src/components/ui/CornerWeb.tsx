import { WEB_RINGS, WEB_SAG, WEB_SIZE, WEB_SPOKES, webPoint } from "@/lib/web-shape";

function at(radius: number, deg: number) {
  const [x, y] = webPoint(radius, deg);
  return `${x.toFixed(1)} ${y.toFixed(1)}`;
}

const SPOKE_PATH = WEB_SPOKES.map((d) => `M${WEB_SIZE} 0 L${at(WEB_SIZE, d)}`).join(" ");
const RING_PATH = WEB_RINGS.map((r) =>
  WEB_SPOKES.slice(1).reduce(
    (path, d, i) => `${path} Q${at(r * WEB_SAG, (WEB_SPOKES[i] + d) / 2)} ${at(r, d)}`,
    `M${at(r, WEB_SPOKES[0])}`,
  ),
).join(" ");

/** The thin web motif. Decorative and static; flip it with transforms for other corners. */
export default function CornerWeb({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WEB_SIZE} ${WEB_SIZE}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      className={className}
    >
      <path d={`${SPOKE_PATH} ${RING_PATH}`} />
    </svg>
  );
}
