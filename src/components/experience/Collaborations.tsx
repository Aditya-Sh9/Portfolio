import Reveal from "@/animations/gsap/Reveal";
import HangingSpider from "@/components/experience/HangingSpider";
import ShippedLog from "@/components/experience/ShippedLog";
import Disclosure from "@/components/ui/Disclosure";
import ExternalLink from "@/components/ui/ExternalLink";
import FactList from "@/components/ui/FactList";
import TagList from "@/components/ui/TagList";
import { COLLABORATIONS } from "@/data/experience";

/**
 * Team work under Experience: two Theme Studio browser extensions built with friends. Built to
 * be scanned: each card leads with the site it themes (so the two never read as the same card),
 * then Aditya's part, the links and the figures. The reasoning and the commit-backed shipped
 * log stay collapsed until asked for. The public credit is the proof (the repos are private).
 *
 * Side by side (lg+) the cards are the same height: the summary, figure labels and credit reserve
 * the same number of lines so links, figures and drawers line up, and the footer sits on the
 * bottom edge. While a drawer is open the cards size themselves, so it never stretches the other.
 */
export default function Collaborations() {
  return (
    <div className="mt-16">
      <Reveal>
        <h3 className="font-display text-4xl leading-none tracking-wide md:text-5xl">
          Collaborations
        </h3>
        <p className="mt-3 max-w-xl text-silver">
          Theme Studio: two browser extensions I built with two friends, live on Chrome
          and Firefox.
        </p>
      </Reveal>

      <Reveal
        as="ul"
        stagger={0.12}
        className="mt-8 grid gap-6 lg:grid-cols-2 lg:has-[details[open]]:items-start"
      >
        {COLLABORATIONS.map((collab) => (
          <li key={collab.id} className="flex flex-col">
            <article className="panel-cut relative flex flex-1 flex-col overflow-hidden border-2 border-steel bg-charcoal p-6 md:p-8">
              {collab.spider && <HangingSpider className="absolute top-0 right-8" />}

              <header className={collab.spider ? "pr-14" : undefined}>
                <h4 className="font-display text-5xl leading-[0.9] tracking-wide md:text-6xl">
                  {collab.site}
                </h4>
                <div aria-hidden className="mt-4 h-1.5 w-12 bg-accent" />
                <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-xs font-bold tracking-widest text-silver uppercase">
                    My part
                  </span>
                  <span className="text-lg font-bold">{collab.part}</span>
                </p>
                <p className="mt-2 max-w-prose leading-relaxed text-silver lg:min-h-[4lh] xl:min-h-[3lh]">
                  {collab.summary}
                </p>
              </header>

              {/* Links sit up top, beside the name, so nobody scrolls to find whose they are. */}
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

              <div className="mt-8 lg:[&_dt]:min-h-[2lh]">
                <FactList facts={collab.facts} />
              </div>

              <div className="mt-8 border-t-2 border-steel">
                <Disclosure title="Why I built it this way">
                  <p className="max-w-prose leading-relaxed text-bone">{collab.why}</p>
                </Disclosure>
                <Disclosure
                  title="What I shipped"
                  meta={`${collab.shipped.length} changes`}
                >
                  <ShippedLog items={collab.shipped} merged={collab.merged} />
                </Disclosure>
              </div>

              <footer className="mt-auto grid gap-5 pt-6">
                <TagList items={collab.stack} label="Tech stack" />
                <figure className="flex flex-col justify-end border-l-2 border-highlight pl-4 lg:min-h-[3.75rem]">
                  <blockquote className="text-sm font-bold text-bone">
                    “{collab.credit}”
                  </blockquote>
                  <figcaption className="mt-1 text-xs text-silver">
                    Credit on the extension’s live page.
                  </figcaption>
                </figure>
              </footer>
            </article>
          </li>
        ))}
      </Reveal>
    </div>
  );
}
