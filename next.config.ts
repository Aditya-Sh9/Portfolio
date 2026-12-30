import createMDX from "@next/mdx";
import type { NextConfig } from "next";

// Files in public/ are served with `max-age=0` unless told otherwise. A name carrying a date or
// version (`-20261210`, `-v2`) never gets new contents, so it can be cached for good; every
// other name may be overwritten in place, so it gets a day.
const IMMUTABLE = "public, max-age=31536000, immutable";
const MODERATE = "public, max-age=86400, stale-while-revalidate=604800";
const cache = (source: string, value: string) => ({
  source,
  headers: [{ key: "Cache-Control", value }],
});

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    // 60 is the About portrait; everything else uses the default 75.
    qualities: [60, 75],
  },
  async headers() {
    // Match files by extension: /projects/<slug> without one is a case-study page. The later
    // rule wins for versioned names.
    return [
      cache("/projects/:slug/:file(.+\\.(?:webp|mp4))", MODERATE),
      cache("/projects/:slug/:file(.+-(?:\\d{8}|v\\d+)\\.(?:webp|mp4))", IMMUTABLE),
      cache("/icons/:path*", MODERATE),
      cache("/den/:path*", MODERATE),
    ];
  },
};

// Case-study bodies in src/content/projects/*.mdx are imported by the route, not routed
// directly, so pageExtensions stays default. No remark/rehype plugins by design.
const withMDX = createMDX({});

export default withMDX(nextConfig);
