import { Backdrop, Move, Sticker } from "@/components/projects/art/parts";

/** The mood line seen through the glass: the same dip, three times over. */
const PATTERN =
  "M140 232C170 232 175 180 195 180C215 180 212 292 234 292C256 292 252 190 273 190C294 190 290 292 312 292C334 292 330 185 351 185C372 185 368 292 390 292C412 292 418 215 460 212";
/** The same days as they look without it: a faint, unremarkable line. */
const DAYS =
  "M-10 268C30 268 38 226 68 232C98 238 100 306 132 300C164 294 168 214 206 222C244 230 252 318 296 310C340 302 340 220 384 228C428 236 424 304 462 296C500 288 510 236 570 240";
const DIPS = [234, 312, 390];

/**
 * SOLACE: a magnifying glass over weeks of check-ins. The quiet, hard-to-name things float
 * around it, and under the glass they line up into a pattern.
 */
export default function SolaceArt() {
  return (
    <>
      <Backdrop id="solace" />

      <g stroke="var(--color-steel)" strokeWidth="2">
        {[56, 112, 168, 224, 280, 336, 392, 448, 504].map((x) => (
          <path key={x} d={`M${x} 110V380`} strokeDasharray="2 8" />
        ))}
      </g>
      <Move kind="fade" delay={1}>
        <path
          d={DAYS}
          fill="none"
          stroke="var(--color-silver)"
          strokeWidth="3"
          opacity="0.5"
        />
        {[
          [68, 232],
          [132, 300],
          [462, 296],
          [530, 247],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="6" fill="var(--color-silver)" />
        ))}
      </Move>

      <Move kind="pop" delay={1.1}>
        <path d="M500 28a40 40 0 1 0 30 66a33 33 0 0 1-30-66z" fill="var(--highlight)" />
      </Move>

      {/* The glass slides across the days and stops where they repeat. */}
      <Move kind="slide" delay={1.2} from={[-120, -20]}>
        <path d="M388 338L466 416" stroke="var(--accent)" strokeWidth="34" />
        <path d="M382 332L460 410" stroke="var(--color-bone)" strokeWidth="22" />
        <circle cx="310" cy="254" r="134" fill="var(--accent)" />
        <circle cx="298" cy="242" r="134" fill="var(--color-ink)" />
        <clipPath id="solace-lens">
          <circle cx="298" cy="242" r="134" />
        </clipPath>
        <g clipPath="url(#solace-lens)">
          <g stroke="var(--color-steel)" strokeWidth="2">
            {[176, 224, 272, 320, 368, 416].map((x) => (
              <path key={x} d={`M${x} 100V390`} />
            ))}
            {[150, 196, 242, 288, 334].map((y) => (
              <path key={y} d={`M150 ${y}H450`} />
            ))}
          </g>
          <path
            d={PATTERN}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="9"
            strokeLinecap="round"
            transform="translate(5 6)"
          />
          <path
            d={PATTERN}
            fill="none"
            stroke="var(--color-bone)"
            strokeWidth="7"
            strokeLinecap="round"
          />
        </g>
        {DIPS.map((x, i) => (
          <Move key={x} kind="pop" delay={2.3 + i * 0.3}>
            <circle
              cx={x}
              cy="292"
              r="18"
              fill="none"
              stroke="var(--highlight)"
              strokeWidth="5"
            />
            <circle cx={x} cy="292" r="6" fill="var(--highlight)" />
          </Move>
        ))}
        <Move kind="fade" delay={3.2}>
          <path
            d="M234 318Q273 354 312 318Q351 354 390 318"
            fill="none"
            stroke="var(--highlight)"
            strokeWidth="4"
            strokeDasharray="8 7"
          />
        </Move>
        <circle
          cx="298"
          cy="242"
          r="134"
          fill="none"
          stroke="var(--color-bone)"
          strokeWidth="10"
        />
        <path
          d="M200 188A112 112 0 0 1 262 136"
          fill="none"
          stroke="var(--color-bone)"
          strokeWidth="7"
          strokeLinecap="round"
          opacity="0.6"
        />
      </Move>

      <Move kind="pop" delay={1.3}>
        <Sticker x={104} y={70} width={158} tilt={-7}>
          low energy
        </Sticker>
      </Move>
      <Move kind="pop" delay={1.5}>
        <Sticker x={322} y={62} width={144} tilt={4}>
          brain fog
        </Sticker>
      </Move>
      <Move kind="pop" delay={1.7}>
        <Sticker x={100} y={170} width={170} tilt={5}>
          mood swings
        </Sticker>
      </Move>
      <Move kind="pop" delay={1.9}>
        <Sticker x={476} y={160} width={118} tilt={-6}>
          just off
        </Sticker>
      </Move>

      <Move kind="pop" delay={3.4}>
        <g transform="rotate(-2 210 432)">
          <path d="M40 414h340v50H40z" fill="var(--accent)" transform="translate(7 7)" />
          <path d="M40 408h238l30-26l4 26h68v50H40z" fill="var(--color-bone)" />
          <text
            x="210"
            y="442"
            textAnchor="middle"
            fontSize="23"
            fontWeight="700"
            fill="var(--color-ink)"
          >
            there might be a pattern here
          </text>
        </g>
      </Move>
    </>
  );
}
