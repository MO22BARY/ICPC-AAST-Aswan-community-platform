// src/config/community.ts
// Everything that makes this copy of the platform belong to one community.
// Running your own copy? This is the file to edit — SETUP.md walks through it.
//
// Nothing secret goes here (that is .env), and nothing a browser cannot read:
// client components, the server and tailwind.config.ts all import it.

/** The Tailwind palettes the Classic and Dark themes can wear. Pages say `sky`; the build paints it in this one. */
export type BrandColor =
  | "sky" | "blue" | "indigo" | "violet" | "purple" | "fuchsia"
  | "rose" | "red" | "orange" | "emerald" | "green" | "teal";

interface CommunityConfig {
  /** Used in page titles and headings. */
  name: string;
  /** Used where space is tight: the achievement cards and the login box. */
  shortName: string;
  /** Used on the logo line and in the browser tab. */
  fullName: string;
  motto: string;
  description: string;
  /**
   * What the scoreboard calls the season it counts now, and the one before it. An admin
   * picks the day between the two in Settings.
   */
  season: { name: string; fullName: string; previous: string };
  /** Footer lines. An empty `supportedBy` leaves that part out. */
  copyright: string;
  supportedBy: string;
  /** A square picture in /public, such as "/images/my-logo.png". null draws the built-in Aswan emblem. */
  logo: string | null;
  /** The square logo shown on the two winter themes. */
  winterLogo: string;
  /** The square picture WhatsApp, Facebook and Discord show beside a link to the site: 300 to 599 pixels wide. */
  shareImage: string;
  /** Browser-tab icon: a square PNG, and an SVG when there is one. */
  iconPng: string;
  iconSvg: string | null;
  brandColor: BrandColor;
  /**
   * The one account that hands out staff roles and resets other admins' passwords.
   * It MUST be the username of your own admin: `npm run db:seed` creates it under this name.
   */
  founderUsername: string;
  /** The footer shows only the channels that have a link. */
  channels: { youtube?: string; codeforces?: string; facebook?: string; discord?: string };
}

export const COMMUNITY: CommunityConfig = {
  name: "ICPC AAST Aswan",
  shortName: "ICPC AAST",
  fullName: "ICPC AAST Aswan Community",
  motto: "Don't stop trying. Sometimes you will reach.",
  description:
    "Competitive programming training hub for ICPC AAST Aswan — Level 1 and Level 2 groups with Codeforces-tracked progress.",
  season: { name: "Winter Camp", fullName: "Winter Camp 2027", previous: "Season 2026" },
  copyright: "2027 ICPC AASTMT Aswan Community",
  supportedBy: "AASTMT Aswan Campus & Upper Egypt ICPC Hub",
  logo: null,
  winterLogo: "/images/winter-camp-logo.jpg",
  shareImage: "/images/winter-camp-share.jpg",
  iconPng: "/images/221-icon.png",
  iconSvg: "/images/221-icon.svg",
  brandColor: "sky",
  founderUsername: "3bdelbary",
  channels: {
    youtube: "https://www.youtube.com/@icpcaastaswancommunity2027",
    codeforces: "https://codeforces.com",
    facebook: "https://www.facebook.com/profile.php?id=61594029809277",
    discord: "https://discord.gg/bEAWbxTsQh",
  },
};

/** "Settings | ICPC AAST Aswan" */
export const pageTitle = (page: string) => `${page} | ${COMMUNITY.name}`;
