export type ProjectAccent = "red" | "blue" | "bone" | "green" | "amber";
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
  /** A key the product is built around (Recaster: Shift). Drawn as a small keycap on its panel. */
  keycap?: string;
  /** Main screenshot, shown on the Selected Work card. `alt` matches the case study's MDX. */
  cover: { src: string; alt: string; position?: string };
  /** Flip to true when `/projects/<slug>` exists (build step 10); the link is hidden until then. */
  hasCaseStudy: boolean;
};

export type Phase = { number: number; name: string; done: boolean; current?: boolean };

export type ActiveProject = Project & { phases: readonly Phase[] };

export const SOLACE: ActiveProject = {
  slug: "solace",
  title: "SOLACE",
  cover: {
    src: "/projects/solace/dashboard.webp",
    alt: "SOLACE dashboard in its dark theme: a hand-drawn greeting card reading Good evening, demo, buttons for today’s check-in and the journal, and a hand-drawn line chart of mood and energy over the past month.",
    position: "object-top",
  },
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
    // 495 backend + 212 frontend (Vitest) + 113 ML service (pytest), run 2026-12-30.
    { value: "820", label: "Unit tests" },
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
  cover: {
    src: "/projects/lexium/home-20261210.webp",
    alt: "The Lexium landing page with the headline Find the right lawyer, and see every step of your case, a search box, and an example case record showing a timeline from Filed to Resolved with a fee held in escrow.",
    position: "object-[25%_top]",
  },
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
    // 63 PHPUnit + 49 Vitest, run 2026-12-30. The 36 feature tests are counted separately.
    { value: "112", label: "Unit tests" },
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
  cover: {
    src: "/projects/cursus/dash-20261210.webp",
    alt: "The Cursus dashboard in its dark amber theme: four metric cards for total tasks, completion rate, tasks completed and in progress, an area chart of tasks due over seven days, and a donut chart of status distribution.",
    position: "object-left-top",
  },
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
    // 57 backend (node:test) + 36 frontend (Vitest), run 2026-12-30. The 51 emulator tests are separate.
    { value: "93", label: "Unit tests" },
  ],
  accent: "amber",
  highlight: "bone",
  links: {
    github: "https://github.com/Aditya-Sh9/Cursus",
    live: "https://getcursus.vercel.app/",
  },
  role: "Design and development, end to end",
  team: "Solo",
  hasCaseStudy: true,
};

// Windows tray app, v1.1.2 released 2026-12-24. Facts: 303 unit tests (plus 30 with real converters) and
// 73 MB idle (repo README, tools/benchmark.py). Conversions never use the network; the only request the app
// can make is the opt-in new-version check in src/updates.py.
export const RECASTER: Project = {
  slug: "recaster",
  title: "Recaster",
  cover: {
    src: "/projects/recaster/site-hero-v11.webp",
    alt: "The Recaster download page in its dark theme: the headline Hold Shift over a file to convert or share it, a Download for Windows button, and an interactive demo of a Downloads window with three files.",
    position: "object-left-top",
  },
  category: "Windows Desktop App",
  tagline: "Hold Shift over a file to convert or share it.",
  description:
    "A free Windows tray app for the moment a file won’t open, upload or send because it’s the wrong type or too big. Hold Shift over it in File Explorer to convert it, shrink it for WhatsApp or Discord, or edit it, all offline on your own PC.",
  marks: ["Hold Shift over it in File Explorer", "all offline on your own PC"],
  period: "Dec 2026",
  status: "Live",
  stack: ["Python", "PySide6", "FFmpeg", "pypdfium2", "Windows UI Automation"],
  facts: [
    { value: "303", label: "Unit tests" },
    { value: "73", label: "MB memory at idle" },
    { value: "0", label: "Files uploaded" },
  ],
  accent: "green",
  highlight: "bone",
  keycap: "Shift",
  links: {
    github: "https://github.com/Aditya-Sh9/Recaster",
    live: "https://getrecaster.vercel.app",
  },
  role: "Design and development, end to end",
  team: "Solo",
  hasCaseStudy: true,
};

/** Selected Work order. */
export const PROJECTS: readonly Project[] = [SOLACE, RECASTER, LEXIUM, CURSUS];
