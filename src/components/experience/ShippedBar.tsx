type ShippedBarProps = {
  /** Fill, 0 to 1. */
  share: number;
  /** Seconds before the fill starts, so a list fills in order. */
  delay?: number;
};

/**
 * A ShippedLog size bar. The HTML holds the final fill, so reduced-motion and no-JS visitors see
 * it as is. It lives inside a closed Disclosure, so the fill plays from zero (scaleX only) as the
 * disclosure opens, from CSS (`.shipped-fill` in globals.css) rather than a scroll trigger, which
 * cannot measure content that is not laid out yet.
 */
export default function ShippedBar({ share, delay = 0 }: ShippedBarProps) {
  return (
    <div aria-hidden className="mt-2 h-1.5 bg-steel">
      <div
        className="shipped-fill h-full origin-left bg-highlight"
        style={{ transform: `scaleX(${share})`, animationDelay: `${delay}s` }}
      />
    </div>
  );
}
