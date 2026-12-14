"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/animations/gsap";
import SpiderGlyph from "@/components/ui/SpiderGlyph";

/** Wide enough for a gutter beside the content, and motion allowed. */
const SHOW = `(min-width: 1280px) and ${MOTION_OK}`;
/** How far down the screen the spider hangs at the top and at the bottom of the page. */
const FROM = 0.3;
const TO = 0.9;
/** Degrees of swing, at most. */
const SWING = 2.5;

/**
 * One silk thread down the right-hand gutter, below the hero: the spider on it is lowered by the
 * page's scroll, and swings when you scroll fast. It ties the sections below the hero to it.
 * Decorative, transform only, and absent on narrow screens and with reduced motion.
 */
export default function ThreadSpider() {
  const rootRef = useRef<HTMLDivElement>(null);
  const silkRef = useRef<HTMLSpanElement>(null);
  const spiderRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      const silk = silkRef.current;
      const spider = spiderRef.current;
      if (!root || !silk || !spider) return;

      const mm = gsap.matchMedia();
      mm.add(SHOW, () => {
        const swing = gsap.quickTo(root, "rotation", { duration: 0.5, ease: "power2" });
        // Back to hanging straight once the scrolling stops.
        const settle = gsap.delayedCall(0.2, () => swing(0)).pause();

        // Not on the hero, which has its own web: the thread comes in once you scroll past.
        const past = () => window.innerHeight * 0.6;
        gsap.set(root, { autoAlpha: 0 });
        ScrollTrigger.create({
          start: past,
          end: "max",
          onToggle: (self) =>
            gsap.to(root, { autoAlpha: self.isActive ? 1 : 0, duration: 0.4 }),
        });

        const lower = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            start: past,
            end: "max",
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });
        lower
          .fromTo(silk, { scaleY: FROM }, { scaleY: TO }, 0)
          .fromTo(
            spider,
            { y: () => window.innerHeight * FROM },
            { y: () => window.innerHeight * TO },
            0,
          );

        ScrollTrigger.create({
          start: 0,
          end: "max",
          onUpdate: (self) => {
            swing(gsap.utils.clamp(-SWING, SWING, self.getVelocity() / 700));
            settle.restart(true);
          },
        });

        return () => settle.kill();
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <div
      ref={rootRef}
      aria-hidden
      className="pointer-events-none fixed top-0 right-[max(2rem,calc((100vw-72rem)/4))] z-20 hidden h-screen w-px origin-top xl:motion-safe:block"
    >
      <span ref={silkRef} className="block h-full w-px origin-top bg-silver/30" />
      <div ref={spiderRef} className="absolute top-0 left-1/2">
        <SpiderGlyph className="-mt-1 size-7 max-w-none -translate-x-1/2 text-silver" />
      </div>
    </div>
  );
}
