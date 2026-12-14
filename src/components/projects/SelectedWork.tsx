import Image from "next/image";
import Reveal from "@/animations/gsap/Reveal";
import Section from "@/components/layout/Section";
import ProjectLinks from "@/components/projects/ProjectLinks";
import DepthShot from "@/components/ui/DepthShot";
import FactList from "@/components/ui/FactList";
import Keycap from "@/components/ui/Keycap";
import Marked from "@/components/ui/Marked";
import SpotlightCard from "@/components/ui/spotlight-card";
import TagList from "@/components/ui/TagList";
import { PROJECTS } from "@/data/projects";
import { SECTION_IDS } from "@/lib/constants";

/** What each project is and why it matters; technical depth lives in the case studies. */
export default function SelectedWork() {
  return (
    <Section id={SECTION_IDS.work} index="03" title="Selected Work">
      <ol className="mt-10 grid gap-10">
        {PROJECTS.map((project, i) => {
          // Alternate the title panel's side. DOM order stays title-first for readers.
          const flipped = i % 2 === 1;

          return (
            <li key={project.slug}>
              <Reveal>
                {/*
                Attachment points for the spider-web transition (built later): the card is
                addressable by `id` / `data-project`, and `data-web-anchor` marks the title
                panel, the stable edge the web will attach to. No behaviour is wired yet.
              */}
                <SpotlightCard
                  as="article"
                  id={`project-${project.slug}`}
                  data-project={project.slug}
                  data-accent={project.accent}
                  data-highlight={project.highlight}
                  data-cut={flipped ? "tr" : "tl"}
                  linked={project.hasCaseStudy}
                  className={`panel-cut grid border-2 border-steel bg-charcoal ${flipped ? "lg:grid-cols-[55fr_45fr]" : "lg:grid-cols-[45fr_55fr]"}`}
                >
                  <div
                    data-web-anchor
                    className={`panel-tint @container relative isolate flex flex-col overflow-hidden border-b-2 border-steel bg-ink px-6 pt-6 md:px-8 md:pt-8 lg:border-b-0 ${flipped ? "lg:order-last lg:border-l-2" : "lg:border-r-2"}`}
                  >
                    <div
                      aria-hidden
                      className="texture-halftone absolute inset-0 -z-10 opacity-60"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs font-bold tracking-widest text-silver uppercase">
                      <p>
                        <span className="text-bone">
                          {String(i + 1).padStart(2, "0")}
                        </span>{" "}
                        / {String(PROJECTS.length).padStart(2, "0")}
                      </p>
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span aria-hidden className="h-2 w-2 bg-highlight" />
                        <span className="text-bone">{project.status}</span>
                        <span className="font-medium">{project.period}</span>
                      </p>
                    </div>
                    {/* Sized from the panel's own width so the title can never clip. */}
                    <h3 className="mt-5 font-display text-[length:clamp(3.75rem,18cqw,6rem)] leading-[0.85] tracking-wide">
                      {project.title}
                    </h3>
                    <div aria-hidden className="mt-4 h-2 w-16 bg-accent" />
                    <div className="mt-4 flex min-h-8 flex-wrap items-center justify-between gap-4">
                      <p className="text-xs font-bold tracking-widest text-silver uppercase">
                        {project.category}
                      </p>
                      {project.keycap && <Keycap label={project.keycap} />}
                    </div>
                    {/* The product itself, running off the bottom and the card's outer edge. */}
                    <div
                      className={`relative mt-7 min-h-52 flex-1 sm:min-h-72 md:min-h-96 lg:min-h-72 ${flipped ? "-mr-8 md:-mr-12" : "-ml-8 md:-ml-9"}`}
                    >
                      <DepthShot className="overflow-hidden border-2 border-bone bg-charcoal shadow-brutal">
                        <Image
                          src={project.cover.src}
                          alt={project.cover.alt}
                          fill
                          sizes="(min-width: 1024px) 640px, 100vw"
                          className={`object-cover ${project.cover.position ?? "object-top"}`}
                        />
                      </DepthShot>
                    </div>
                  </div>

                  <div className="self-center p-6 md:p-8">
                    <p className="max-w-xl leading-relaxed text-silver">
                      <Marked text={project.description} marks={project.marks} />
                    </p>
                    <div className="mt-8">
                      <FactList facts={project.facts} variant="project" />
                    </div>
                    <div className="mt-6">
                      <TagList items={project.stack} label="Tech stack" />
                    </div>
                    <div className="mt-8">
                      <ProjectLinks project={project} />
                    </div>
                  </div>
                </SpotlightCard>
              </Reveal>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
