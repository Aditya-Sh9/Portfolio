import { ArrowUpRight } from "lucide-react";
import WebLink from "@/animations/web/WebLink";
import ExternalLink, { LINK_STYLES } from "@/components/ui/ExternalLink";
import type { Project } from "@/data/projects";

export default function ProjectLinks({
  project,
  showCaseStudy = true,
}: {
  project: Project;
  /** False on the case study itself, so it does not link to its own page. */
  showCaseStudy?: boolean;
}) {
  const { title, slug, links, hasCaseStudy } = project;

  return (
    <ul className="flex flex-wrap gap-4">
      {links.live && (
        <li>
          <ExternalLink href={links.live} context={title} variant="primary">
            Live
          </ExternalLink>
        </li>
      )}
      <li>
        <ExternalLink href={links.github} context={title}>
          GitHub
        </ExternalLink>
      </li>
      {hasCaseStudy && showCaseStudy && (
        <li>
          {/* `data-card-link`: a linked SpotlightCard sends clicks on its body here, and its
              hover lights this button so the card says where it goes. */}
          <WebLink
            href={`/projects/${slug}`}
            direction="next"
            data-card-link
            className={`${LINK_STYLES.secondary} group-hover/card:border-interactive group-hover/card:text-bone`}
          >
            Case study
            <ArrowUpRight
              aria-hidden
              size={14}
              className="text-interactive transition-transform duration-200 group-hover/card:translate-x-0.5 group-hover/card:-translate-y-0.5"
            />
          </WebLink>
        </li>
      )}
    </ul>
  );
}
