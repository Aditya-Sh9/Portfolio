/**
 * Two hand-drawn marks for Contact: an uneven double underline for the headline and a looping
 * arrow for the email. Plain SVG strokes (no handwriting font is in the design system), decorative,
 * and static. `non-scaling-stroke` keeps the pen weight constant however wide they stretch.
 */
export function ScribbleUnderline({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 300 22"
      preserveAspectRatio="none"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path
        d="M3 13 C 40 5, 75 17, 115 9 S 190 15, 230 8 S 280 12, 297 6"
        stroke="currentColor"
        strokeWidth="4"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M22 18 C 95 13, 170 19, 282 12"
        stroke="currentColor"
        strokeWidth="2"
        strokeOpacity="0.6"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** A looping arrow that comes in from the right and points left, at whatever precedes it. */
export function CurlyArrow({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 240 96"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M232 10 C 214 52, 176 70, 140 58 C 108 46, 112 16, 134 20 C 158 25, 146 66, 102 74 C 70 80, 40 72, 12 66" />
      <path d="M28 54 L10 66 L25 83" />
    </svg>
  );
}
