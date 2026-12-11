/**
 * Origin that absolute URLs (canonical links, the social preview image, robots and sitemap)
 * resolve against. NEXT_PUBLIC_SITE_URL wins, then Vercel's production URL, and localhost for
 * local builds. The live site is https://www.adityasayshi.com (the bare domain redirects to it).
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");
