export type ExperienceEntry = {
  id: string;
  organization: string;
  /** Shown small, under the period. */
  organizationNote?: string;
  role: string;
  period: string;
  /** Verified figures only (CV). */
  facts: readonly { value: string; label: string }[];
  highlights: readonly string[];
  /** Phrases of the highlights lifted for skimmers (exact substrings). */
  marks?: readonly string[];
  stack: readonly string[];
  certificateUrl?: string;
};

/**
 * One thing Aditya shipped, with the commits that prove it. `added` is lines added in those
 * commits (from GitHub's stats; mechanical renames excluded), so the size bar shows the work.
 */
export type ShippedItem = {
  title: string;
  detail: string;
  commits: readonly string[];
  added: number;
  files: number;
};

export type Collaboration = {
  id: string;
  /** The extension's full name, used as link context for screen readers. */
  name: string;
  /** The site the extension themes: the card's title, so the two cards tell apart at a glance. */
  site: string;
  /** What Aditya owned, as a short noun phrase ("My part: ..."). */
  part: string;
  /** Peak users are Aditya's figures; the rest are counted from the commits. */
  facts: readonly { value: string; label: string }[];
  summary: string;
  /** Why he built it the way he did, in his voice. */
  why: string;
  shipped: readonly ShippedItem[];
  /** How the work reached the team's default branch. */
  merged: string;
  /** The public credit line, quoted exactly from the live page. */
  credit: string;
  stack: readonly string[];
  liveUrl: string;
  storeUrl: string;
  /** Hangs a spider on silk from the card's top edge (the theme he built there). */
  spider?: boolean;
};

/**
 * Team projects with two friends (not his main projects). The repos are private, so the card
 * links the live pages and store listings, which credit him publicly. Sources: the commit
 * history and the live pages (2026-12-02), and Aditya for the user counts and the "why".
 */
export const COLLABORATIONS: readonly Collaboration[] = [
  {
    id: "theme-studio-leetcode",
    name: "Theme Studio for LeetCode",
    site: "LeetCode",
    part: "The Web Crawler theme",
    facts: [
      { value: "~5k", label: "Users at peak" },
      { value: "1k", label: "Lines I added" },
      { value: "7", label: "Animated verdict moments" },
    ],
    summary:
      "A charcoal-and-crimson theme for the LeetCode problem page, with its own animated verdict moments and sound.",
    why: "I wanted one theme to carry a personal signature. I've read comics and fiction all my life, and one web-slinging hero has always been my favourite, so Web Crawler is my tribute to him. Every web, spider, sound and line of copy is original, with no borrowed names, logos or artwork. That keeps it clear of copyright and leaves the reference for the people who get it.",
    shipped: [
      {
        title: "The Web Crawler theme",
        detail:
          "Near-black charcoal with crimson and electric blue as the only colours. An orb web in each panel, spiders hanging from silk, matching syntax colours.",
        commits: ["27231f8"],
        added: 316,
        files: 17,
      },
      {
        title: "Seven verdict moments",
        detail:
          "A web spins across Accepted, a strand snaps on Wrong Answer, a swarm drops on Memory Limit, each with an HTTP-style status line. Transform and opacity only, with a still fallback for reduced motion. Two test scripts render and replay every moment.",
        commits: ["e87ac50"],
        added: 458,
        files: 4,
      },
      {
        title: "A sound system",
        detail:
          "Recorded clips per moment with synthesised fallbacks, decoded once to avoid autoplay warnings, trimmed from 790 KB to 244 KB.",
        commits: ["2a33f80"],
        added: 199,
        files: 15,
      },
      {
        title: "Polish and fixes",
        detail:
          "A crimson Accepted moment, copyright-risk audio replaced, LeetCode's dark mode forced under the theme, and a Note editor fix for every theme.",
        commits: ["59025f6", "25f9a9a", "839c748"],
        added: 27,
        files: 8,
      },
    ],
    merged: "Merged through PR #1",
    credit: "Built by Vinay Tiwari with Ankit Sinha and Aditya Sharma.",
    stack: ["JavaScript", "CSS", "Manifest V3", "Web Audio API"],
    liveUrl: "https://extensions.vinaytz.com/theme-studio",
    storeUrl:
      "https://chromewebstore.google.com/detail/theme-studio-for-leetcode/iidoaalgfihfabciblibhmijlmnmngho",
    spider: true,
  },
  {
    id: "theme-studio-codeforces",
    name: "Theme Studio for Codeforces",
    site: "Codeforces",
    part: "The Classic and Classic Dark themes",
    facts: [
      { value: "~3k", label: "Users at peak" },
      { value: "1.6k", label: "Lines I wrote" },
      { value: "39", label: "Automated checks" },
    ],
    summary:
      "Codeforces' own look with a modern finish, quality-of-life helpers and a beginner guide, plus a Dark variant.",
    why: "Codeforces has a loyal, hardcore audience who know exactly where everything is, so Classic keeps its colours and every element in place and changes only the finish. Regulars lose nothing. For newcomers the site becomes far less daunting: a beginner guide explains rating, divisions and virtual contests, and small conveniences fill gaps Codeforces never closed.",
    shipped: [
      {
        title: "The Classic theme, guide and harness",
        detail:
          "Codeforces' white page, blue and layout with Inter, pill tabs, hairline tables and verdict pills. Helpers: rating beside the title, Copy all inputs, Jump to my row, keyboard shortcuts. A beginner guide, contributor docs, and 39 checks on synthetic pages that send no requests to codeforces.com.",
        commits: ["b741480"],
        added: 1482,
        files: 21,
      },
      {
        title: "Classic Dark",
        detail:
          "A dark variant behind a checkbox on the popup card, re-read live when toggled, with its own harness checks.",
        commits: ["95c083e", "9cd6b86"],
        added: 186,
        files: 8,
      },
      {
        title: "Docs",
        detail: "The README rewritten to cover every theme in the extension.",
        commits: ["62df6d0"],
        added: 7,
        files: 1,
      },
    ],
    merged: "Merged into the themes branch and through PR #2",
    credit:
      "Built by Vinay Tiwari with Ankit Sinha and Aditya Sharma. Classic by Aditya.",
    stack: ["JavaScript", "CSS", "Manifest V3"],
    liveUrl: "https://extensions.vinaytz.com/theme-studio-codeforces",
    storeUrl:
      "https://chromewebstore.google.com/detail/theme-studio-for-codeforc/phohcpflpigogagnaebfohloipmdeoka",
  },
];

/** Source: CV. Newest first. */
export const EXPERIENCE: readonly ExperienceEntry[] = [
  {
    id: "vanillakart",
    organization: "Vanillakart",
    organizationNote: "Subsidiary of Emvity Brushflicks Creative Hub Pvt. Ltd.",
    role: "Web Development Intern",
    period: "Sep 2025 — Nov 2025",
    facts: [
      { value: "6", label: "Client websites" },
      { value: "3", label: "Sites with the mobile nav bug fixed" },
      { value: "2", label: "Months" },
    ],
    highlights: [
      "Built and maintained responsive client websites using the MERN stack and WordPress.",
      "Fixed a mobile navigation bug affecting 3 client sites, improving frontend responsiveness and UI/UX consistency across devices.",
      "Strengthened practical knowledge of database integration, responsive design, and collaborative development through real-world, project-based delivery.",
    ],
    marks: ["MERN stack and WordPress", "Fixed a mobile navigation bug affecting 3 client sites"],
    stack: ["MongoDB", "ExpressJS", "ReactJS", "NodeJS", "WordPress", "JavaScript"],
    certificateUrl:
      "https://drive.google.com/file/d/1q9YPR7aYaUnBE6IgJwJcQDxGyQOlckSB/view?usp=sharing",
  },
];
