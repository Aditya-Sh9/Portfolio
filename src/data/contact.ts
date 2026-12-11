export const CONTACT = {
  email: "adityasharma.reach@gmail.com",
} as const;

/**
 * Profile links, in display order. Sources: CV (LinkedIn, GitHub) and Aditya (LeetCode, X).
 * `icon` is a file in `public/icons/social/` (Devicon / Simple Icons, one-colour).
 * The X handle is also the `twitter.creator` in page metadata.
 */
export const PROFILE_LINKS = [
  {
    id: "linkedin",
    icon: "linkedin",
    label: "LinkedIn",
    handle: "AdityaSharma1060",
    href: "https://www.linkedin.com/in/AdityaSharma1060",
  },
  {
    id: "github",
    icon: "github",
    label: "GitHub",
    handle: "Aditya-Sh9",
    href: "https://github.com/Aditya-Sh9",
  },
  {
    id: "leetcode",
    icon: "leetcode",
    label: "LeetCode",
    handle: "Aditya_sh106",
    href: "https://leetcode.com/u/Aditya_sh106/",
  },
  {
    id: "x",
    icon: "x",
    label: "X",
    handle: "Aditya_Shh9",
    href: "https://x.com/Aditya_Shh9",
  },
] as const;
