"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/animations/gsap";
import SpiderGlyph from "@/components/ui/SpiderGlyph";

type HangingSpiderProps = {
  className?: string;
};

/**
 * A small spider on a silk thread pinned to its card's top edge: a nod to the Web Crawler
 * theme the card describes. Once, as the card arrives, it drops with a bounce and swings to
 * rest (transform only). It rises a little while the card is hovered. The start state lives in
 * globals.css (`[data-spider]`), so no-JS and reduced-motion visitors see it hanging still.
 * The card must clip its overflow, so the spider is hidden above the edge before it drops.
 */
export default function HangingSpider({ className }: HangingSpiderProps) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const tl = gsap
          .timeline({ paused: true })
          .fromTo(
            el,
            // y: 0 clears the CSS start offset, which GSAP would otherwise read in as pixels.
            { y: 0, yPercent: -100 },
            { yPercent: 0, duration: 1.1, ease: "bounce.out" },
          )
          .fromTo(
            el,
            { rotation: 8 },
            { rotation: 0, duration: 1.4, ease: "elastic.out(1, 0.3)" },
            0.55,
          );

        ScrollTrigger.create({
          trigger: el.parentElement ?? el,
          start: "top 70%",
          once: true,
          onEnter: () => tl.play(),
        });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <div
      ref={ref}
      aria-hidden
      data-spider=""
      className={`pointer-events-none origin-top ${className ?? ""}`}
    >
      {/* The hover lift sits on its own element so it never fights GSAP's transform. */}
      <div className="flex flex-col items-center transition-transform duration-300 ease-out group-hover:-translate-y-4">
        <span className="h-14 w-px bg-silver/50" />
        <SpiderGlyph className="-mt-1 size-7 text-silver" />
      </div>
    </div>
  );
}
