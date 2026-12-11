import TechLogo from "@/components/ui/TechLogo";
import { techFor } from "@/data/tech";

type TagListProps = {
  items: readonly string[];
  label: string;
};

/**
 * A compact, wrapping row of technologies for cards: every one is written out, with its logo
 * beside it where there is one (`data/tech.ts`), so nothing depends on hover.
 */
export default function TagList({ items, label }: TagListProps) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => {
        const tech = techFor(item);

        return (
          <li
            key={item}
            className="flex min-h-8 items-center gap-2 border border-steel px-2.5 py-1 text-xs font-medium text-bone"
          >
            {tech && (
              <span aria-hidden className="flex gap-1 text-silver">
                <TechLogo icons={tech.icons} className="size-4" />
              </span>
            )}
            {tech?.label ?? item}
          </li>
        );
      })}
    </ul>
  );
}
