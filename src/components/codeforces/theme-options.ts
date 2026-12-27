// src/components/codeforces/theme-options.ts
// The four looks, as the top bar and the settings page both offer them.
import { CloudSnow, Moon, Snowflake, Sun, type LucideIcon } from "lucide-react";
import { type CFTheme } from "@/context/CodeforcesThemeContext";

export interface ThemeOption {
  id: CFTheme;
  label: string;
  subtitle: string;
  Icon: LucideIcon;
  /** The icon's colour on the button that opens the list. */
  tint: string;
  /** Shows this option on that button while its look is on. */
  shownOn: string;
  swatchBg: string;
  swatchAccent: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: "winter",
    label: "Winter Camp",
    subtitle: "The standard look",
    Icon: Snowflake,
    tint: "text-[#3c6e8c]",
    shownOn: "winter:inline-flex",
    swatchBg: "#faf6ec",
    swatchAccent: "#4b84a6",
  },
  {
    id: "arctic",
    label: "Arctic Night",
    subtitle: "Dark frosted ice",
    Icon: CloudSnow,
    tint: "text-cyan-300",
    shownOn: "arctic:inline-flex",
    swatchBg: "#0b1929",
    swatchAccent: "#38bdf8",
  },
  {
    id: "dark",
    label: "Dark",
    subtitle: "Codeforces dark",
    Icon: Moon,
    tint: "text-sky-400",
    shownOn: "night:inline-flex",
    swatchBg: "#121214",
    swatchAccent: "#0ea5e9",
  },
  {
    id: "classic",
    label: "Classic",
    subtitle: "Codeforces light",
    Icon: Sun,
    tint: "text-amber-500",
    shownOn: "classic:inline-flex",
    swatchBg: "#f7f7f7",
    swatchAccent: "#0000ee",
  },
];
