import Reveal from "@/animations/gsap/Reveal";
import HangingSpider from "@/components/experience/HangingSpider";
import ShippedLog from "@/components/experience/ShippedLog";
import ExternalLink from "@/components/ui/ExternalLink";
import FactList from "@/components/ui/FactList";
import TagList from "@/components/ui/TagList";
import { COLLABORATIONS } from "@/data/experience";

/**
 * Team work under Experience: two browser extensions built with friends. Each card says what
 * Aditya owned and why he built it that way, sizes the work by what shipped, and backs it with
 * the live page's public credit (the source repos are private).
 */
export default function Collaborations() {
  return (
    <div className="mt-16">
      <Reveal>
        <h3 className="font-display text-4xl leading-none tracking-wide md:text-5xl">
          Collaborations
        </h3>
        <p className="mt-3 max-w-xl text-silver">
          Two browser extensions I built with two friends, live on the Chrome and Firefox
          stores. Below is the part I owned in each, and why I built it the way I did.
        </p>
      </Reveal>

      <Reveal as="ul" stagger={0.12} className="mt-8 grid gap-6 lg:grid-cols-2">
        {COLLABORATIONS.map((collab) => (
          <li key={collab.id} className="flex">
            <article className="group panel-cut relative flex w-full flex-col overflow-hidden border-2 border-steel bg-charcoal p-6 transition-colors duration-150 hover:border-interactive md:p-8">
              {collab.spider && <HangingSpider className="absolute top-0 right-8" />}

              <header className={collab.spider ? "pr-14" : undefined}>
                <p className="text-xs font-bold tracking-widest text-silver uppercase">
                  {collab.platform}
                </p>
                <h4 className="mt-3 font-display text-4xl leading-[0.9] tracking-wide md:text-5xl">
                  {collab.name}
                </h4>
                <div aria-hidden className="mt-4 h-1.5 w-12 bg-accent" />
                <p className="mt-3 text-lg font-bold">{collab.role}</p>
                <p className="mt-2 leading-relaxed text-silver">{collab.summary}</p>
              </header>

              <div className="mt-6">
                <FactList facts={collab.facts} />
              </div>

              <section className="mt-8 border-l-2 border-highlight pl-5">
                <h5 className="text-xs font-bold tracking-widest text-silver uppercase">
                  Why I built it this way
                </h5>
                <p className="mt-3 leading-relaxed text-bone">{collab.why}</p>
              </section>

              <div className="mt-8 border-t-2 border-steel pt-6">
                <ShippedLog items={collab.shipped} merged={collab.merged} />
              </div>

              {/* Pinned to the bottom so the two cards' footers line up. */}
              <div className="mt-auto pt-8">
                <figure className="border-t-2 border-steel pt-5">
                  <blockquote className="text-sm font-bold text-bone">
                    “{collab.credit}”
                  </blockquote>
                  <figcaption className="mt-1 text-xs text-silver">
                    Credit on the extension’s live page. The source is private; the commit
                    hashes above are from its history.
                  </figcaption>
                </figure>

                <div className="mt-6">
                  <TagList items={collab.stack} label="Tech stack" />
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <ExternalLink
                    href={collab.liveUrl}
                    context={collab.name}
                    variant="primary"
                  >
                    Live page
                  </ExternalLink>
                  <ExternalLink href={collab.storeUrl} context={collab.name}>
                    Chrome Web Store
                  </ExternalLink>
                </div>
              </div>
            </article>
          </li>
        ))}
      </Reveal>
    </div>
  );
}
