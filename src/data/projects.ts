export type ProjectAccent = "red" | "blue" | "bone";
/** Secondary highlight (5%). Maps to `data-highlight`; both values are existing palette tokens. */
export type ProjectHighlight = "gold" | "bone";

export type Project = {
  slug: string;
  title: string;
  category: string;
  /** Optional one-line hook, shown where a project is featured. */
  tagline?: string;
  description: string;
  /** Phrases of `description` lifted for skimmers (exact substrings; one or two). */
  marks?: readonly string[];
  period: string;
  status: "In active development" | "Live";
  stack: readonly string[];
  /** Verified figures only (CV, Projects.md or Aditya's confirmation). */
  facts: readonly { value: string; label: string }[];
  accent: ProjectAccent;
  highlight: ProjectHighlight;
  links: { github: string; live?: string };
  /** Case-study at-a-glance strip; shown only when set. */
  role?: string;
  team?: string;
  /** Flip to true when `/projects/<slug>` exists (build step 10); the link is hidden until then. */
  hasCaseStudy: boolean;
};

export type Phase = { number: number; name: string; done: boolean; current?: boolean };

export type ActiveProject = Project & { phases: readonly Phase[] };

export const SOLACE: ActiveProject = {
  slug: "solace",
  title: "SOLACE",
  category: "AI Wellness Platform",
  tagline:
    "You’re not imagining it. There’s more to how you feel — and maybe a pattern in it.",
  description:
    "An emotionally intelligent AI wellness companion that helps you notice the quiet, hard-to-name things — low energy, brain fog, mood swings — and surfaces honest, non-clinical patterns in your own data, without ever diagnosing or prescribing.",
  marks: ["emotionally intelligent AI wellness companion", "non-clinical patterns in your own data"],
  period: "May 2026 — Present",
  status: "In active development",
  stack: [
    "Next.js",
    "TypeScript",
    "GSAP",
    "Lenis",
    "Tiptap",
    "Express",
    "FastAPI",
    "scikit-learn",
    "PostgreSQL",
    "Supabase",
    "Prisma",
    "Gemini API",
  ],
  facts: [
    { value: "182", label: "Automated tests" },
    { value: "3", label: "Deployed services" },
  ],
  accent: "red",
  highlight: "gold",
  links: {
    github: "https://github.com/Aditya-Sh9/Solace",
    live: "https://at-solace.vercel.app",
  },
  role: "Design and development, end to end",
  team: "Solo",
  hasCaseStudy: true,
  // Source: the SOLACE README (2026-10-24): Phases 0–6 are done, Phase 7 is next but not
  // started (so no phase is `current`). It stays a labelled roadmap, never a card headline.
  phases: [
    { number: 0, name: "Monorepo, deploy pipeline, Supabase", done: true },
    { number: 1, name: "Auth + animated onboarding", done: true },
    { number: 2, name: "Daily check-in + dashboard", done: true },
    { number: 3, name: "Rule engine + Gemini insights", done: true },
    { number: 4, name: "Personal ML pattern model", done: true },
    { number: 5, name: "Encrypted journal", done: true },
    { number: 6, name: "Cycle-aware wellness section", done: true },
    { number: 7, name: "Polish, accessibility, docs, deploy hardening", done: false },
  ],
};

export const LEXIUM: Project = {
  slug: "lexium",
  title: "Lexium",
  category: "Legal Services Marketplace",
  description:
    "A full-stack marketplace connecting citizens with verified legal professionals, covering the whole journey from finding a provider and booking a consultation to filing a case, tracking it, leaving a review and releasing the escrowed payment.",
  marks: ["connecting citizens with verified legal professionals", "escrowed payment"],
  period: "Apr 2026 — May 2026",
  status: "Live",
  // Stack per the Lexium README, plus Docker (confirmed by Aditya, 2026-09-20).
  stack: [
    "React",
    "Vite",
    "Tailwind CSS",
    "Laravel",
    "PHP",
    "MongoDB",
    "Firebase Authentication",
    "Docker",
  ],
  facts: [
    { value: "6", label: "Provider types" },
    { value: "3", label: "User roles" },
    { value: "50+", label: "Test transactions" },
  ],
  accent: "bone",
  highlight: "gold",
  links: {
    github: "https://github.com/Aditya-Sh9/Lexium",
    live: "https://lexium-law.vercel.app/",
  },
  role: "Design and development, end to end",
  team: "Solo",
  hasCaseStudy: true,
};

// Renamed from Pulse (2026-12-02): repo, live URL and slug moved with it.
export const CURSUS: Project = {
  slug: "cursus",
  title: "Cursus",
  category: "Project Management Platform",
  description:
    "A full-stack task management platform for teams to organize, track and collaborate on projects, with real-time updates, team messaging, analytics dashboards, role-based access control, and Board, List, Table and Calendar views.",
  marks: ["real-time updates", "role-based access control"],
  period: "Feb 2026 — Apr 2026",
  status: "Live",
  stack: ["MongoDB", "Express", "React", "Node.js", "Firebase", "Socket.io"],
  facts: [
    // Bebas has no lowercase, so the unit lives in the label.
    { value: "<2", label: "Sec. update latency" },
    { value: "4", label: "Task views" },
    { value: "10", label: "Test workspaces" },
  ],
  accent: "blue",
  highlight: "gold",
  links: {
    github: "https://github.com/Aditya-Sh9/Cursus",
    live: "https://getcursus.vercel.app/",
  },
  role: "Design and development, end to end",
  team: "Solo",
  hasCaseStudy: true,
};

// Figures measured with the repo's tools/benchmark.py on v1.1.0 (2026-12-10).
export const RECASTER: Project = {
  slug: "recaster",
  title: "Recaster",
  category: "Windows File Utility",
  description:
    "An offline Windows tray app: hold Shift over any file to convert it, shrink it for WhatsApp or Discord, or edit it, without uploading anything. It idles at 73 MB of memory and turns a one-minute 1080p video into a Discord-ready file in 3.8 seconds.",
  marks: ["hold Shift over any file", "without uploading anything"],
  period: "Dec 2026",
  status: "Live",
  stack: ["Python", "PySide6", "FFmpeg", "Pillow", "PDFium", "PyInstaller"],
  facts: [
    { value: "231", label: "Conversion routes" },
    { value: "132", label: "Automated tests" },
    { value: "73", label: "MB memory at idle" },
  ],
  accent: "blue",
  highlight: "gold",
  links: {
    github: "https://github.com/Aditya-Sh9/Recaster",
    live: "https://getrecaster.vercel.app/",
  },
  role: "Design and development, end to end",
  team: "Solo",
  hasCaseStudy: false,
};

/** Selected Work order. */
export const PROJECTS: readonly Project[] = [SOLACE, RECASTER, LEXIUM, CURSUS];
