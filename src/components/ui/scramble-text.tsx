"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Adapted from "Scramble Text" by dqnamo on 21st.dev
 * (https://21st.dev/@dqnamo/components/scramble-text). 21st.dev is approved for the
 * Experience > Collaborations block only (Aditya, 2026-12-02); do not reuse it elsewhere
 * without asking.
 *
 * Changes from the original: it starts when scrolled into view (once) instead of on mount;
 * the server HTML holds the real text, so no-JS visitors and crawlers see it; the final text
 * holds the width so nothing shifts while it scrambles; screen readers get the plain text
 * without a live region; the glyph set is configurable (hex by default, for commit hashes);
 * no `cn` helper.
 */

const HEX = "0123456789abcdef";

type ScrambleTextProps = {
  children: string;
  className?: string;
  /** Milliseconds between steps; one more character settles each step. */
  intervalMs?: number;
  /** Milliseconds to wait after the text enters the viewport. */
  delayMs?: number;
  /** Characters the scramble cycles through. */
  glyphs?: string;
};

function scramble(text: string, revealed: number, glyphs: string) {
  return Array.from(text, (char, i) =>
    i < revealed || char.trim() === ""
      ? char
      : glyphs[Math.floor(Math.random() * glyphs.length)],
  ).join("");
}

/** Text that decodes itself from random glyphs, left to right, once it scrolls into view. */
export default function ScrambleText({
  children,
  className,
  intervalMs = 40,
  delayMs = 0,
  glyphs = HEX,
}: ScrambleTextProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(children);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let timer: number | undefined;
    let wait: number | undefined;
    const length = Array.from(children).length;

    const run = () => {
      let revealed = 0;
      setDisplay(scramble(children, 0, glyphs));
      timer = window.setInterval(() => {
        revealed += 1;
        setDisplay(scramble(children, revealed, glyphs));
        if (revealed >= length) window.clearInterval(timer);
      }, intervalMs);
    };

    // Matches Reveal's "top 88%" start, so the text scrambles as its row fades in.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        wait = window.setTimeout(run, delayMs);
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      window.clearTimeout(wait);
      window.clearInterval(timer);
    };
  }, [children, intervalMs, delayMs, glyphs]);

  return (
    <span ref={ref} className={`relative inline-block ${className ?? ""}`}>
      <span className="sr-only">{children}</span>
      {/* The final text reserves the width; the live glyphs sit over it. */}
      <span aria-hidden className="invisible">
        {children}
      </span>
      <span aria-hidden className="absolute inset-0 whitespace-pre">
        {display}
      </span>
    </span>
  );
}
