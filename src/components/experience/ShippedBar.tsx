"use client";

import { useRef } from "react";
import { gsap, MOTION, MOTION_OK, useGSAP } from "@/animations/gsap";

type ShippedBarProps = {
  /** Fill, 0 to 1. */
  share: number;
};

/**
 * A ShippedLog size bar. The server HTML already holds the final fill, so no-JS and
 * reduced-motion visitors see it as is; otherwise it fills from zero (scaleX only) as its row
 * reveals. The row is still hidden by Reveal at that point, so the reset never shows.
 */
export default function ShippedBar({ share }: ShippedBarProps) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(
          el,
          { scaleX: 0 },
          {
            scaleX: share,
            duration: MOTION.section,
            delay: 0.2,
            ease: MOTION.ease,
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [share] },
  );

  return (
    <div aria-hidden className="mt-2 h-1.5 bg-steel">
      <div
        ref={ref}
        className="h-full origin-left bg-highlight"
        style={{ transform: `scaleX(${share})` }}
      />
    </div>
  );
}
