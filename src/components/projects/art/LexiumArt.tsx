import { Backdrop, Move } from "@/components/projects/art/parts";

/** A case's statuses, in order, as the product names them. */
const STAGES = [
  { label: "Pending", x: 64 },
  { label: "Under review", x: 204 },
  { label: "In progress", x: 356 },
  { label: "Resolved", x: 496 },
];

/** A faint sunburst behind the balance. */
const RAYS = Array.from({ length: 24 }, (_, i) => {
  const a = (i * Math.PI) / 12;
  const to = (da: number) =>
    `${(280 + 420 * Math.cos(a + da)).toFixed(1)} ${(190 + 420 * Math.sin(a + da)).toFixed(1)}`;
  return `M280 190L${to(-0.04)}L${to(0.04)}Z`;
}).join("");

/** The strings and bowl of one pan, hung from (x, 130). */
function Pan({ x }: { x: number }) {
  return (
    <>
      <path
        d={`M${x} 130L${x - 62} 244M${x} 130L${x + 62} 244`}
        stroke="var(--color-silver)"
        strokeWidth="3"
      />
      <path
        d={`M${x - 70} 244H${x + 70}A70 38 0 0 1 ${x - 70} 244Z`}
        fill="var(--color-bone)"
      />
      <circle cx={x} cy="130" r="9" fill="var(--highlight)" />
    </>
  );
}

/**
 * Lexium: a balance that settles level, with the case file on one side and the fee on the
 * other, held in escrow in the middle while the timeline underneath fills up to Resolved.
 */
export default function LexiumArt() {
  return (
    <>
      <Backdrop id="lexium" />
      <path d={RAYS} fill="var(--color-bone)" opacity="0.045" />

      {/* Column and plinth, with their hard shadow. */}
      <path d="M278 132h20v204h-20zM196 344h184v24H196z" fill="var(--color-ink)" />
      <path
        d="M270 124h20v204h-20zM214 322h132l18 14H196zM188 336h184v24H188z"
        fill="var(--color-bone)"
      />

      <Move kind="beam" delay={1.1}>
        <path d="M110 138h352" stroke="var(--color-ink)" strokeWidth="14" />
        <path d="M104 130h352" stroke="var(--color-bone)" strokeWidth="14" />
      </Move>

      <Move kind="pan-l" delay={1.1}>
        <g transform="translate(76 160) rotate(-5 36 42)">
          <path d="M8 8H58L80 30V92H8Z" fill="var(--color-ink)" />
          <path
            d="M0 0H50L72 22V84H0Z"
            fill="var(--color-charcoal)"
            stroke="var(--color-bone)"
            strokeWidth="4"
          />
          <path d="M50 0V22H72" fill="none" stroke="var(--color-bone)" strokeWidth="4" />
          <path
            d="M13 36H56M13 50H56M13 64H40"
            stroke="var(--color-silver)"
            strokeWidth="5"
          />
        </g>
        <Pan x={110} />
      </Move>

      <Move kind="pan-r" delay={1.1}>
        <circle cx="457" cy="211" r="40" fill="var(--color-ink)" />
        <circle cx="450" cy="204" r="40" fill="var(--highlight)" />
        <circle
          cx="450"
          cy="204"
          r="30"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="3"
        />
        <text
          x="450"
          y="219"
          textAnchor="middle"
          fontSize="42"
          fontWeight="700"
          fill="var(--color-ink)"
        >
          ₹
        </text>
        <Pan x={450} />
      </Move>

      <circle
        cx="280"
        cy="130"
        r="20"
        fill="var(--highlight)"
        stroke="var(--color-ink)"
        strokeWidth="5"
      />

      {/* The escrow lock on the column. */}
      <Move kind="pop" delay={2.2}>
        <path
          d="M257 238v-15a23 23 0 0 1 46 0v15"
          fill="none"
          stroke="var(--color-bone)"
          strokeWidth="10"
        />
        <path d="M212 242h152v58H212z" fill="var(--color-ink)" />
        <path
          d="M204 234h152v58H204z"
          fill="var(--highlight)"
          stroke="var(--color-ink)"
          strokeWidth="3"
        />
        <text
          x="280"
          y="278"
          textAnchor="middle"
          className="font-display"
          fontSize="42"
          letterSpacing="4"
          fill="var(--color-ink)"
        >
          ESCROW
        </text>
      </Move>

      <g transform="translate(438 62) rotate(-11)">
        <Move kind="stamp" delay={2.9}>
          <rect
            x="-86"
            y="-32"
            width="172"
            height="64"
            fill="var(--color-ink)"
            stroke="var(--highlight)"
            strokeWidth="5"
          />
          <rect
            x="-77"
            y="-23"
            width="154"
            height="46"
            fill="none"
            stroke="var(--highlight)"
            strokeWidth="2"
          />
          <text
            textAnchor="middle"
            y="13"
            className="font-display"
            fontSize="38"
            letterSpacing="5"
            fill="var(--highlight)"
          >
            VERIFIED
          </text>
        </Move>
      </g>

      {/* The case timeline filling up. */}
      <path d="M64 412H496" stroke="var(--color-steel)" strokeWidth="8" />
      {STAGES.slice(1).map(({ x }, i) => (
        <Move key={x} kind="wipe" delay={2 + i * 0.5}>
          <rect
            x={STAGES[i].x}
            y="408"
            width={x - STAGES[i].x}
            height="8"
            fill="var(--color-bone)"
          />
        </Move>
      ))}
      {STAGES.map(({ label, x }, i) => (
        <g key={label}>
          <rect
            x={x - 14}
            y="398"
            width="28"
            height="28"
            fill="var(--color-ink)"
            stroke="var(--color-silver)"
            strokeWidth="3"
          />
          <Move kind="pop" delay={1.8 + i * 0.5}>
            <rect
              x={x - 14}
              y="398"
              width="28"
              height="28"
              fill={i === STAGES.length - 1 ? "var(--highlight)" : "var(--color-bone)"}
              stroke="var(--color-ink)"
              strokeWidth="3"
            />
          </Move>
          <text
            x={x}
            y="458"
            textAnchor="middle"
            fontSize="20"
            fontWeight="700"
            fill="var(--color-bone)"
          >
            {label}
          </text>
        </g>
      ))}
    </>
  );
}
