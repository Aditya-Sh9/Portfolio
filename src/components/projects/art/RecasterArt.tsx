import { Backdrop, Move } from "@/components/projects/art/parts";

/** What goes in and what comes out, one pair per column. */
const PAIRS = [
  { from: "HEIC", to: "JPG", x: 46 },
  { from: "MP4", to: "GIF", x: 221 },
  { from: "DOCX", to: "PDF", x: 396 },
];

/** The popup's tabs after the selected one. */
const TABS = [
  { label: "Convert", x: 232 },
  { label: "Share", x: 332 },
  { label: "Edit", x: 413 },
  { label: "Info", x: 482 },
];

/** A page with a folded corner, 96 by 118, from its top-left. */
const PAGE = "M0 0H68L96 28V118H0Z";
const FOLD = "M68 0V28H96Z";

/**
 * Recaster: hold the Shift key, and each file comes back as the type you needed. The keycap is
 * the product's signature; the tabs are the popup's own.
 */
export default function RecasterArt() {
  return (
    <>
      <Backdrop id="recaster" />

      <Move kind="fade" delay={1}>
        <rect
          x="30"
          y="28"
          width="500"
          height="54"
          fill="var(--color-ink)"
          stroke="var(--color-bone)"
          strokeWidth="3"
        />
        <rect x="40" y="37" width="138" height="36" fill="var(--accent)" />
        <g fontSize="21" fontWeight="700" textAnchor="middle">
          <text x="109" y="62" fill="var(--color-ink)">
            Most used
          </text>
          {TABS.map(({ label, x }) => (
            <text key={label} x={x} y="62" fill="var(--color-silver)">
              {label}
            </text>
          ))}
        </g>
      </Move>

      {PAIRS.map(({ from, to, x }, i) => (
        <g key={from}>
          <g transform={`translate(${x} 112) rotate(-9 48 59)`}>
            <Move kind="pop" delay={1 + i * 0.15}>
              <path
                d={PAGE}
                fill="var(--color-steel)"
                stroke="var(--color-silver)"
                strokeWidth="3"
              />
              <path d={FOLD} fill="var(--color-silver)" />
              <text
                x="12"
                y="42"
                className="font-display"
                fontSize="32"
                letterSpacing="1.5"
                fill="var(--color-bone)"
              >
                {from}
              </text>
            </Move>
          </g>
          {/* The result flies up out of the key. */}
          <Move kind="slide" delay={2.2 + i * 0.2} from={[(1 - i) * 90, 150]}>
            <g transform={`translate(${x + 30} 172) rotate(7 48 59)`}>
              <path d={PAGE} fill="var(--color-ink)" transform="translate(9 9)" />
              <path
                d={PAGE}
                fill="var(--accent)"
                stroke="var(--color-bone)"
                strokeWidth="3"
              />
              <path d={FOLD} fill="var(--color-bone)" />
              <text
                x="48"
                y="86"
                textAnchor="middle"
                className="font-display"
                fontSize="48"
                letterSpacing="2"
                fill="var(--color-ink)"
              >
                {to}
              </text>
            </g>
          </Move>
        </g>
      ))}

      {/* Impact lines as the key goes down. */}
      <Move kind="pop" delay={2}>
        <g stroke="var(--accent)" strokeWidth="8" strokeLinecap="round">
          <path d="M78 350L34 330M70 392H24M78 432L36 452" />
          <path d="M482 350L526 330M490 392H536M482 432L524 452" />
        </g>
      </Move>

      {/* The keycap: a fixed base, and a top that is pressed into it once. */}
      <path
        d="M104 354H456L470 464H90Z"
        fill="var(--accent)"
        stroke="var(--color-bone)"
        strokeWidth="4"
      />
      <Move kind="press" delay={1.7}>
        <rect
          x="108"
          y="322"
          width="344"
          height="112"
          fill="var(--color-ink)"
          stroke="var(--color-bone)"
          strokeWidth="5"
        />
        <rect
          x="122"
          y="334"
          width="316"
          height="88"
          fill="none"
          stroke="var(--color-steel)"
          strokeWidth="3"
        />
        <path
          d="M182 346L218 384H200V410H164V384H146Z"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="7"
        />
        <text
          x="323"
          y="409"
          textAnchor="middle"
          className="font-display"
          fontSize="86"
          letterSpacing="8"
          fill="var(--color-bone)"
        >
          SHIFT
        </text>
      </Move>

      {/* The pointer resting on a file. */}
      <Move kind="slide" delay={1.3} from={[70, 50]}>
        <path
          d="M336 152l0 56l15-13l11 25l15-7l-11-24h21z"
          fill="var(--color-bone)"
          stroke="var(--color-ink)"
          strokeWidth="4"
        />
      </Move>
    </>
  );
}
