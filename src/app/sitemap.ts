import type { MetadataRoute } from "next";
import { PROJECTS } from "@/data/projects";
import { SITE_URL } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    ...PROJECTS.filter((p) => p.hasCaseStudy).map((p) => `/projects/${p.slug}`),
  ];
  return paths.map((path) => ({ url: new URL(path, SITE_URL).href }));
}
