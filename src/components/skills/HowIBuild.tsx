import Reveal from "@/animations/gsap/Reveal";
import Section from "@/components/layout/Section";
import SpotlightCard from "@/components/ui/spotlight-card";
import TechLogo from "@/components/ui/TechLogo";
import { PROJECTS } from "@/data/projects";
import { CORE_FOUNDATIONS, SKILL_GROUPS } from "@/data/skills";
import { techFor } from "@/data/tech";
import { SECTION_IDS } from "@/lib/constants";

/** Names of the projects whose stack lists this technology exactly, e.g. "SOLACE · Cursus". */
function usedIn(name: string) {
  return PROJECTS.filter((project) => project.stack.includes(name))
    .map((project) => project.title)
    .join(" · ");
}

/**
 * The technologies in four compact columns, then the concepts underneath them. Deliberately no
 * bars, levels, ratings or percentages. A tile also says which of the projects use it (from the
 * projects' own stacks), so the section reads as "what I built with", not "what I have heard of".
 */
export default function HowIBuild() {
  return (
    <Section id={SECTION_IDS.build} index="06" title="How I Build">
      <Reveal
        as="ul"
        stagger={0.1}
        className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4"
      >
        {SKILL_GROUPS.map((group, i) => (
          <li key={group.id}>
            {/* Red for interaction only; the spotlight's core is bone, not gold. */}
            <SpotlightCard
              as="article"
              data-accent="red"
              data-highlight="bone"
              className="h-full border-2 border-steel bg-charcoal p-3 sm:p-4"
            >
              <p className="text-xs font-bold tracking-widest text-silver uppercase">
                <span className="text-bone">{String(i + 1).padStart(2, "0")}</span> /{" "}
                {String(SKILL_GROUPS.length).padStart(2, "0")}
              </p>
              <h3 className="mt-2 font-display text-4xl leading-none tracking-wide lg:text-3xl xl:text-4xl">
                {group.title}
              </h3>
              <div aria-hidden className="mt-3 h-1.5 w-12 bg-accent" />
              {/* Two abreast on phones, where one column would run very long. */}
              <ul
                aria-label={`${group.title} technologies`}
                className="mt-4 grid grid-cols-2 gap-1.5 md:grid-cols-1"
              >
                {group.items.map((item) => (
                  <TechTile key={item} name={item} />
                ))}
              </ul>
            </SpotlightCard>
          </li>
        ))}
      </Reveal>

      <Reveal className="mt-4">
        <div className="border-2 border-steel bg-ink p-4 xl:flex xl:items-center xl:justify-between xl:gap-6">
          <h3 className="text-xs font-bold tracking-widest text-silver uppercase">
            <span className="text-bone">Core</span> / Foundations
          </h3>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 xl:mt-0">
            {CORE_FOUNDATIONS.map((item) => (
              <li key={item} className="flex items-center gap-2 text-sm font-medium">
                <span aria-hidden className="h-2 w-2 bg-silver" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </Reveal>
    </Section>
  );
}

/** Logo + name (always visible, so nothing depends on hover) + the projects that use it. */
function TechTile({ name }: { name: string }) {
  const tech = techFor(name);
  const projects = usedIn(name);

  return (
    <li
      // A long name takes the whole row on phones rather than breaking mid-word.
      className={`${name.length > 18 ? "col-span-2 md:col-span-1" : ""} flex min-h-11 items-center gap-2 border border-steel bg-ink px-2 py-1 text-silver transition-colors duration-150 hover:border-accent hover:text-bone sm:gap-3 sm:px-3`}
    >
      {tech && <TechLogo icons={tech.icons} className="size-5" />}
      <span className="min-w-0 break-words">
        <span className="block text-sm leading-snug font-medium text-bone">{name}</span>
        {projects && <span className="block text-xs text-silver">{projects}</span>}
      </span>
    </li>
  );
}
