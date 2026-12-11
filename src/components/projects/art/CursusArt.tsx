import { Backdrop, Move } from "@/components/projects/art/parts";

/** The three ideas the product is organised around, lowest step first. */
const STEPS = [
  { name: "PATH", x: 34, y: 344, fill: "var(--color-ink)", text: "var(--color-bone)" },
  { name: "RANK", x: 198, y: 274, fill: "var(--color-steel)", text: "var(--color-bone)" },
  { name: "RELAY", x: 362, y: 204, fill: "var(--accent)", text: "var(--color-ink)" },
];

/** One task, caught at each status on its way up. */
const CARDS = [
  { status: "To do", x: 42, y: 280 },
  { status: "In progress", x: 206, y: 210 },
];

/** Rays around the dot. */
const RAYS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  const at = (r: number) =>
    `${(436 + r * Math.cos(a)).toFixed(1)} ${(70 + r * Math.sin(a)).toFixed(1)}`;
  return `M${at(53)}L${at(66)}`;
}).join("");

/**
 * Cursus: the mark drawn large, steps climbing to a dot for "done". A task climbs them from To
 * do to Complete, and the app says so in its own voice.
 */
export default function CursusArt() {
  return (
    <>
      <Backdrop id="cursus" />

      {STEPS.map(({ name, x, y, fill, text }, i) => (
        <Move key={name} kind="slide" delay={1 + i * 0.2} from={[0, 90]}>
          <rect
            x={x + 12}
            y={y + 12}
            width="164"
            height={456 - y}
            fill="var(--accent)"
            opacity="0.45"
          />
          <rect
            x={x}
            y={y}
            width="164"
            height={456 - y}
            fill={fill}
            stroke="var(--color-bone)"
            strokeWidth="4"
          />
          <text
            x={x + 82}
            y="436"
            textAnchor="middle"
            className="font-display"
            fontSize="58"
            letterSpacing="4"
            fill={text}
          >
            {name}
          </text>
        </Move>
      ))}

      {/* The route the work takes. */}
      <Move kind="fade" delay={2.3}>
        <path
          d="M104 266C112 220 150 200 194 212M268 196C284 160 320 144 356 150"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="6"
          strokeDasharray="2 13"
          strokeLinecap="round"
        />
      </Move>

      {CARDS.map(({ status, x, y }, i) => (
        <Move key={status} kind="pop" delay={1.7 + i * 0.4}>
          <rect
            x={x}
            y={y}
            width="148"
            height="52"
            fill="var(--color-ink)"
            stroke="var(--color-silver)"
            strokeWidth="3"
            strokeDasharray="9 6"
          />
          <text
            x={x + 74}
            y={y + 33}
            textAnchor="middle"
            fontSize="21"
            fontWeight="700"
            fill="var(--color-silver)"
          >
            {status}
          </text>
        </Move>
      ))}

      {/* The live card hops from the middle step to the top one. */}
      <Move kind="slide" delay={2.5} from={[-156, 70]}>
        <g transform="rotate(-4 444 164)">
          <rect x="378" y="146" width="148" height="52" fill="var(--color-ink)" />
          <rect
            x="370"
            y="138"
            width="148"
            height="52"
            fill="var(--color-bone)"
            stroke="var(--color-ink)"
            strokeWidth="3"
          />
          <rect x="370" y="138" width="12" height="52" fill="var(--accent)" />
          <text
            x="450"
            y="172"
            textAnchor="middle"
            fontSize="22"
            fontWeight="700"
            fill="var(--color-ink)"
          >
            Complete
          </text>
        </g>
      </Move>

      {/* The dot: done. */}
      <Move kind="pop" delay={3.1}>
        <path d={RAYS} stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" />
      </Move>
      <Move kind="stamp" delay={3}>
        <circle cx="444" cy="78" r="40" fill="var(--color-ink)" />
        <circle
          cx="436"
          cy="70"
          r="40"
          fill="var(--accent)"
          stroke="var(--color-bone)"
          strokeWidth="4"
        />
        <path
          d="M416 71l14 14l27-29"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="9"
        />
      </Move>

      <Move kind="pop" delay={3.5}>
        <g transform="rotate(-4 182 92)">
          <path d="M44 66h266v72H44z" fill="var(--accent)" />
          <path d="M34 56h266v24l34 6l-34 18v24H34z" fill="var(--color-bone)" />
          <text
            x="167"
            y="108"
            textAnchor="middle"
            className="font-display"
            fontSize="48"
            letterSpacing="2"
            fill="var(--color-ink)"
          >
            Done. +10 XP.
          </text>
        </g>
      </Move>
    </>
  );
}
