/**
 * A bowl of ramen from a certain shop, swirl fish cake and all, with a leaf drifting past.
 * Decorative; original line art in the design tokens. Motion is CSS only (globals.css).
 */

/** The fish cake's scalloped edge. */
const SCALLOPS = Array.from({ length: 14 }, (_, i) => {
  const at = (turn: number, r: number) => {
    const a = (turn / 14) * Math.PI * 2;
    return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
  };
  return `${i === 0 ? `M${at(0, 23)}` : ""} Q${at(i + 0.5, 28)} ${at(i + 1, 23)}`;
}).join("");

/** Its swirl: an even spiral, two and a bit turns outward. */
const SWIRL = Array.from({ length: 70 }, (_, i) => {
  const a = i * 0.21;
  const r = 2 + i * 0.23;
  return `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
}).join("");

export default function RamenNod() {
  return (
    <div aria-hidden className="relative mx-auto w-64 max-w-full lg:absolute lg:right-6 lg:bottom-full lg:mb-2 lg:w-48">
      <svg viewBox="0 0 240 200" fill="none" className="w-full overflow-visible">
        {/* Steam */}
        <g className="stroke-silver" strokeWidth="3" strokeLinecap="round">
          <path className="ramen-steam" d="M70 62 q-12 -13 0 -26 t0 -26" />
          <path className="ramen-steam" d="M112 56 q-12 -13 0 -26 t0 -26" />
          <path className="ramen-steam" d="M154 62 q-12 -13 0 -26 t0 -26" />
        </g>

        {/* Back of the rim and the broth */}
        <ellipse cx="112" cy="102" rx="96" ry="30" className="fill-bone" />
        <ellipse cx="112" cy="102" rx="86" ry="23" className="fill-hero-amber" />

        {/* Nori */}
        <path
          d="M136 62 L174 70 L164 110 L128 104 Z"
          className="fill-steel stroke-hero-green"
          strokeWidth="2"
        />

        {/* Noodles */}
        <g className="stroke-bone/70" strokeWidth="3" strokeLinecap="round">
          <path d="M38 102 q10 -10 20 0 t20 0 t20 0 t20 0" />
          <path d="M48 112 q10 -9 20 0 t20 0 t20 0 t20 0 t18 -2" />
          <path d="M56 92 q10 -9 20 0 t20 0" />
        </g>

        {/* Half an egg */}
        <ellipse
          cx="160"
          cy="106"
          rx="24"
          ry="14"
          className="fill-bone stroke-ink"
          strokeWidth="2"
        />
        <ellipse cx="160" cy="106" rx="11" ry="7" className="fill-hero-gold" />

        {/* The fish cake, leaning back in the broth */}
        <g transform="translate(92 96) rotate(-8) scale(1 0.82)">
          <path d={`${SCALLOPS}Z`} className="fill-bone stroke-ink" strokeWidth="2.5" />
          <path
            d={SWIRL}
            className="stroke-hero-red"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>

        {/* Chopsticks */}
        <g className="stroke-hero-amber" strokeWidth="5" strokeLinecap="round">
          <path d="M124 104 L228 34" />
          <path d="M140 110 L234 50" />
        </g>

        {/* Bowl */}
        <path
          d="M16 102 C16 118 59 132 112 132 S208 118 208 102 C208 148 170 184 112 184 S16 148 16 102 Z"
          className="fill-bone stroke-ink"
          strokeWidth="2.5"
        />
        <path
          d="M22 122 C45 140 75 147 112 147 S179 140 202 122"
          className="stroke-hero-red"
          strokeWidth="5"
        />
        <text
          x="112"
          y="171"
          textAnchor="middle"
          className="fill-ink font-display text-[22px] tracking-[0.18em]"
        >
          ICHIRAKU
        </text>
        <path d="M82 184 h60 l-6 10 h-48 Z" className="fill-bone" />
      </svg>

      {/* The leaf falls the height of the box, swaying as it goes. */}
      <span className="leaf-fall absolute -top-10 right-2 bottom-0 block w-6">
        <svg viewBox="0 0 24 24" className="leaf-sway size-6">
          <path
            d="M3 21 C3 9 11 3 22 2 C22 13 15 21 3 21 Z"
            className="fill-hero-green"
          />
          <path d="M2 22 L16 8" className="stroke-ink" strokeWidth="1.4" />
        </svg>
      </span>
    </div>
  );
}
