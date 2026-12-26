// src/components/dashboard/SettingsAppearanceCard.tsx
"use client";

import { Check, CloudSnow, Keyboard, Moon, Snowflake, Sun } from "lucide-react";
import {
  isWinterTheme,
  useCFTheme,
  type CFTheme,
} from "@/context/CodeforcesThemeContext";
import { cn } from "@/lib/utils";

const THEME_CARDS: {
  id: CFTheme;
  label: string;
  subtitle: string;
  Icon: typeof Snowflake;
  swatchBg: string;
  swatchAccent: string;
}[] = [
  {
    id: "winter",
    label: "Winter Camp",
    subtitle: "The standard look",
    Icon: Snowflake,
    swatchBg: "#faf6ec",
    swatchAccent: "#4b84a6",
  },
  {
    id: "arctic",
    label: "Arctic Night",
    subtitle: "Frosted ice glass",
    Icon: CloudSnow,
    swatchBg: "#0b1929",
    swatchAccent: "#38bdf8",
  },
  {
    id: "dark",
    label: "Dark",
    subtitle: "Codeforces dark",
    Icon: Sun,
    swatchBg: "#121214",
    swatchAccent: "#0ea5e9",
  },
  {
    id: "classic",
    label: "Classic",
    subtitle: "Codeforces light",
    Icon: Moon,
    swatchBg: "#f7f7f7",
    swatchAccent: "#0000ee",
  },
];

export function SettingsAppearanceCard() {
  const { theme, setTheme, snowEnabled, toggleSnow } = useCFTheme();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {THEME_CARDS.map((option) => {
          const Icon = option.Icon;
          const selected = theme === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setTheme(option.id)}
              aria-pressed={selected}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border p-3 text-left transition-all",
                selected
                  ? "border-sky-400 bg-sky-50/80 ring-1 ring-sky-300 dark:border-cyan-400/60 dark:bg-sky-950/40 dark:ring-cyan-400/40"
                  : "border-gray-200 bg-transparent hover:border-gray-300 hover:bg-gray-50 dark:border-zinc-800 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/50"
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-300/80 dark:border-zinc-700"
                  style={{ backgroundColor: option.swatchBg }}
                >
                  <Icon className="h-4 w-4" style={{ color: option.swatchAccent }} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-gray-900 dark:text-gray-100">
                    {option.label}
                  </span>
                  <span className="block truncate text-[11px] text-gray-500 dark:text-gray-400">
                    {option.subtitle}
                  </span>
                </span>
              </span>
              {selected && (
                <Check className="h-4 w-4 shrink-0 text-sky-600 dark:text-cyan-300" />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200/80 pt-3 dark:border-zinc-800/80">
        <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
          <Keyboard className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300" aria-hidden="true" />
          <span>
            Tip: press{" "}
            <kbd className="rounded border border-gray-300 bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gray-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-200">
              T
            </kbd>{" "}
            anywhere to toggle light &amp; dark quickly.
          </span>
        </div>

        {isWinterTheme(theme) && (
          <button
            type="button"
            role="switch"
            aria-checked={snowEnabled}
            onClick={toggleSnow}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-100 dark:border-zinc-700 dark:text-gray-200 dark:hover:bg-zinc-800"
          >
            <Snowflake className="h-3.5 w-3.5 text-sky-500 dark:text-cyan-300" />
            <span>Falling snow</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold",
                snowEnabled
                  ? "bg-sky-100 text-sky-700 dark:bg-cyan-500/20 dark:text-cyan-200"
                  : "bg-gray-200 text-gray-500 dark:bg-zinc-700 dark:text-gray-400"
              )}
            >
              {snowEnabled ? "ON" : "OFF"}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
