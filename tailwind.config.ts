import type { Config } from "tailwindcss";
import palettes from "tailwindcss/colors";
import plugin from "tailwindcss/plugin";
import { COMMUNITY } from "./src/config/community";

// Pages are written in `sky`. Another brand colour takes its place across the whole
// build, main buttons and focus rings included; plain sky keeps each theme's own shade.
const brand = COMMUNITY.brandColor === "sky" ? null : palettes[COMMUNITY.brandColor];

const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
        serif: ["var(--font-serif)", "Playfair Display", "Georgia", "serif"],
      },
      colors: {
        ...(brand && { sky: brand }),
        // The Root Cup's own palette; its values are in globals.css.
        cup: Object.fromEntries(
          ["ground", "paper", "tint", "press", "line", "ink", "soft", "main", "on-main", "glow", "gold", "seam"].map(
            (name) => [name, `rgb(var(--cup-${name}) / <alpha-value>)`]
          )
        ),
        // The camp pass has its own as well.
        camp: Object.fromEntries(
          ["face", "stub", "ink", "soft", "main", "far", "near", "snow", "line", "yes", "no"].map((name) => [
            name,
            `rgb(var(--camp-${name}) / <alpha-value>)`,
          ])
        ),
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: brand ? brand[500] : "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: brand ? brand[600] : "hsl(var(--primary))",
          foreground: brand ? "#ffffff" : "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [
    require("tailwindcss-animate"),
    // One variant for each look. The look is on <html> before the first paint, so a part that
    // is written with these is right from the start, not only once the page has woken up.
    plugin(({ addVariant }) => {
      addVariant("winter", "html.cf-theme-winter &");
      addVariant("arctic", "html.cf-theme-arctic &");
      addVariant("night", "html.cf-theme-dark &");
      addVariant("classic", "html.cf-theme-classic &");
    }),
  ],
};

export default config;
