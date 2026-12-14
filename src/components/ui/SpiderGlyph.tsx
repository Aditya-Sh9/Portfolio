/** The small spider of the web motif, seen from above. Shared by every thread it hangs on. */
export default function SpiderGlyph({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={className}>
      <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path d="M12 13 L6 9 L3 4 M12 16 L5 15 L1 12 M12 19 L5 21 L2 26 M13 21 L8 26 L7 31" />
        <path d="M20 13 L26 9 L29 4 M20 16 L27 15 L31 12 M20 19 L27 21 L30 26 M19 21 L24 26 L25 31" />
      </g>
      <circle cx="16" cy="9" r="3" className="fill-silver" />
      <ellipse cx="16" cy="18" rx="5" ry="6" className="fill-bone" />
      {/* The crimson hourglass: the theme's one red mark. */}
      <path
        d="M14.5 15.5 L17.5 15.5 L16 18 L17.5 20.5 L14.5 20.5 L16 18 Z"
        className="fill-accent"
      />
    </svg>
  );
}
