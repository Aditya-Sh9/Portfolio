import { ArrowUpRight } from "lucide-react";
import Reveal from "@/animations/gsap/Reveal";
import WebLink from "@/animations/web/WebLink";
import Section from "@/components/layout/Section";
import { LINK_STYLES } from "@/components/ui/ExternalLink";
import SpotlightCard from "@/components/ui/spotlight-card";
import { SOLACE } from "@/data/projects";
import { SECTION_IDS } from "@/lib/constants";

/**
 * What is happening now with the primary active project (SOLACE): its status and the roadmap as
 * one track of phases. What the project is, and its figures and links, live once, in Selected
 * Work. The card has the angular corner cut and the section carries a few speed lines
 * (motion = "now").
 */
export default function CurrentlyBuilding() {
  const project = SOLACE;

  return (
    <Section
      id={SECTION_IDS.building}
      index="04"
      title="Currently Building"
      field="speed"
    >
      <Reveal className="mt-10">
        <SpotlightCard
          as="article"
          data-accent={project.accent}
          data-highlight={project.highlight}
          linked={project.hasCaseStudy}
          className="panel-cut border-2 border-bone bg-charcoal shadow-brutal [--cut-line:var(--color-bone)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-b-2 border-steel px-6 py-5 md:px-10">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <h3 className="font-display text-5xl leading-none tracking-wide">
                {project.title}
              </h3>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold tracking-widest text-silver uppercase">
                <span aria-hidden className="h-2 w-2 bg-highlight" />
                <span className="text-bone">{project.status}</span>
                <span>{project.period}</span>
              </p>
            </div>
            <WebLink
              href={`/projects/${project.slug}`}
              direction="next"
              data-card-link
              className={LINK_STYLES.secondary}
            >
              Case study
              <ArrowUpRight aria-hidden size={14} className="text-interactive" />
              <span className="sr-only">: {project.title}</span>
            </WebLink>
          </div>

          <div className="px-6 pt-8 pb-10 md:px-10">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <h4 className="font-display text-4xl leading-none tracking-wide md:text-5xl">
                Roadmap{" "}
                <span className="whitespace-nowrap text-silver">/ Phases 0–7</span>
              </h4>
              <p className="text-sm text-silver">
                Progress as recorded in the project README.
              </p>
            </div>
            {/* Two per row on phones, four on tablets, one continuous track on desktop. */}
            <ol className="mt-8 grid grid-cols-2 gap-y-8 md:mt-10 md:grid-cols-4 lg:grid-cols-8">
              {project.phases.map(({ number, name, done }) => (
                <li key={number}>
                  <p
                    aria-hidden
                    className={`font-display text-7xl leading-[0.8] tracking-wide md:text-8xl ${done ? "text-bone" : "text-silver/45"}`}
                  >
                    {number}
                  </p>
                  {/* Done segments are filled, the rest outlined. */}
                  <div
                    aria-hidden
                    className={`mt-4 h-6 md:h-10 ${done ? "bg-accent shadow-[inset_-3px_0_0_0_var(--color-charcoal)]" : "border-[3px] border-accent"}`}
                  />
                  <p
                    className={`mt-3 pr-3 text-sm leading-snug md:mt-4 ${done ? "text-bone" : "text-silver"}`}
                  >
                    <span className="sr-only">Phase {number}: </span>
                    {name}
                    <span className="sr-only">
                      {done ? " (complete)" : " (not started)"}
                    </span>
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </SpotlightCard>
      </Reveal>
    </Section>
  );
}
