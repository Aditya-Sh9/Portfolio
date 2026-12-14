"use client";

import { useRef, type ReactNode } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/animations/gsap";

/**
 * Depth for a project screenshot. As the card scrolls in, the shot stands up from leaning
 * back; under a mouse it tilts after the pointer and lifts off the card (`.depth-shot` in
 * globals.css, fed by SpotlightCard's `--tx` / `--ty`). Two elements, so the scroll movement
 * and the hover movement never fight over one transform.
 */
export default function DepthShot({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(
          el,
          {
            rotationX: 24,
            y: 56,
            scale: 0.94,
            transformPerspective: 900,
            transformOrigin: "50% 100%",
          },
          {
            rotationX: 0,
            y: 0,
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: el.parentElement,
              start: "top bottom",
              end: "top 35%",
              scrub: 0.5,
            },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className="absolute inset-x-0 top-0 -bottom-1">
      <div className={`depth-shot relative size-full ${className}`}>{children}</div>
    </div>
  );
}
