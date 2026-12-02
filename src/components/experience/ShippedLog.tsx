import ShippedBar from "@/components/experience/ShippedBar";
import ScrambleText from "@/components/ui/scramble-text";
import type { ShippedItem } from "@/data/experience";

type ShippedLogProps = {
  items: readonly ShippedItem[];
  /** How the work reached the team's default branch, shown under the list. */
  merged: string;
};

const fmt = new Intl.NumberFormat("en-US");

/**
 * What Aditya shipped, item by item, sized by the work rather than by commit count (he commits
 * in large batches). Each bar is lines added relative to the card's largest item, on a square-root
 * scale so small fixes still show; the exact figure and the proving commits sit beside it.
 * It sits inside a "What I shipped" Disclosure, which names it; the hashes decode as it opens.
 */
export default function ShippedLog({ items, merged }: ShippedLogProps) {
  const max = Math.max(...items.map((item) => item.added));

  return (
    <div>
      <ol className="grid gap-6">
        {items.map((item, i) => {
          const share = Math.max(0.04, Math.sqrt(item.added / max));
          return (
            <li key={item.title} className="grid grid-cols-[2rem_1fr] gap-x-3">
              <span
                aria-hidden
                className="pt-0.5 text-xs font-bold tracking-widest text-highlight tabular-nums"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-bold text-bone">{item.title}</p>
                  <p className="text-xs font-bold tracking-widest text-silver uppercase tabular-nums">
                    +{fmt.format(item.added)} lines · {item.files}{" "}
                    {item.files === 1 ? "file" : "files"}
                  </p>
                </div>
                <ShippedBar share={share} delay={0.1 + i * 0.08} />
                <p className="mt-3 text-sm leading-relaxed text-silver">{item.detail}</p>
                <p className="mt-2 text-xs font-bold tracking-widest text-silver tabular-nums">
                  <span className="sr-only">Commits: </span>
                  {item.commits.map((hash, j) => (
                    <span key={hash}>
                      {j > 0 && <span aria-hidden> · </span>}
                      <ScrambleText className="text-highlight" delayMs={250 + j * 120}>
                        {hash}
                      </ScrambleText>
                    </span>
                  ))}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-6 text-xs font-bold tracking-widest text-silver uppercase">
        {merged} · source private, hashes from its history
      </p>
    </div>
  );
}
