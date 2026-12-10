import { ArrowBigUp } from "lucide-react";

/**
 * A small keyboard key, Recaster's signature: the whole product is "hold Shift". Neo-brutalist
 * (hard border, offset shadow in the active accent), decorative, so it is hidden from screen
 * readers; the page's text already says what the key does.
 */
export default function Keycap({ label }: { label: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex items-center gap-2 border-2 border-bone bg-ink px-3 py-1.5 text-xs font-bold tracking-widest text-bone uppercase shadow-brutal-sm"
    >
      <ArrowBigUp size={16} className="text-accent" />
      {label}
    </span>
  );
}
