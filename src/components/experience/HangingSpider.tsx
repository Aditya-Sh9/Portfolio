"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/animations/gsap";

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
        <svg viewBox="0 0 32 32" className="-mt-1 size-7 text-silver">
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
      </div>
    </div>
  );
}
