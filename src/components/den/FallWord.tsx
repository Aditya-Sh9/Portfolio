"use client";

import { openDen } from "@/den/open";

/**
 * The word "fall" in the hero quote: the way into the Den. It looks like the rest of the sentence
 * apart from a rare flicker (`.den-word` in globals.css). Hovering or focusing it already starts
 * the download, so the click feels immediate.
 */
export default function FallWord({ children }: { children: string }) {
  return (
    <button
      type="button"
      data-den-word
      className="den-word"
      aria-label={`${children} (opens a hidden 3D version of this site)`}
      onPointerEnter={() => void import("@/components/den/DenMode")}
      onFocus={() => void import("@/components/den/DenMode")}
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        openDen({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
      }}
    >
      {children}
    </button>
  );
}
