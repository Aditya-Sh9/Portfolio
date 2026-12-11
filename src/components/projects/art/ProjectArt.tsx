import type { ComponentType } from "react";
import CursusArt from "@/components/projects/art/CursusArt";
import LexiumArt from "@/components/projects/art/LexiumArt";
import RecasterArt from "@/components/projects/art/RecasterArt";
import SolaceArt from "@/components/projects/art/SolaceArt";

const ART: Record<string, ComponentType> = {
  solace: SolaceArt,
  recaster: RecasterArt,
  lexium: LexiumArt,
  cursus: CursusArt,
};

/**
 * The poster beside a case study's title: one drawing per project of what the product does.
 * Plain SVG in the project's accent and highlight, decorative (the header's text says it all).
 * Its pieces arrive once, on load, and then hold still; reduced motion shows the finished frame.
 * A project without a drawing gets nothing.
 */
export default function ProjectArt({ slug }: { slug: string }) {
  const Art = ART[slug];
  if (!Art) return null;

  return (
    <div
      aria-hidden
      data-art={slug}
      className="border-2 border-bone bg-charcoal shadow-[8px_8px_0_0_var(--accent)] lg:rotate-2 lg:shadow-[12px_12px_0_0_var(--accent)]"
    >
      <svg viewBox="0 0 560 480" focusable="false" className="block h-auto w-full">
        <Art />
      </svg>
    </div>
  );
}
