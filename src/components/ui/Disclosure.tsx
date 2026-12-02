import { Plus } from "lucide-react";
import type { ReactNode } from "react";

type DisclosureProps = {
  title: string;
  /** A short at-a-glance figure on the closed row, so it says something before it is opened. */
  meta?: string;
  children: ReactNode;
};

/**
 * A collapsed detail row (native <details>: keyboard and screen readers get it for free, and it
 * works without JS). Used to keep cards scannable: the headline facts stay visible, the depth
 * opens on demand. Opening fades the body in (`.disclosure-body` in globals.css). It opens on
 * click, not hover, so a card never changes height under a passing pointer.
 */
export default function Disclosure({ title, meta, children }: DisclosureProps) {
  return (
    <details className="group/disclosure border-b-2 border-steel">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-xs font-bold tracking-widest text-silver uppercase transition-colors duration-150 hover:text-bone [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <span className="flex items-center gap-3">
          {meta && <span className="font-medium tabular-nums">{meta}</span>}
          <Plus
            aria-hidden
            size={16}
            className="shrink-0 text-interactive transition-transform duration-200 group-open/disclosure:rotate-45"
          />
        </span>
      </summary>
      <div className="disclosure-body pt-2 pb-6">{children}</div>
    </details>
  );
}
