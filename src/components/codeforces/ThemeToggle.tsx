// src/components/codeforces/ThemeToggle.tsx
"use client";

import React, { useEffect, useState } from "react";
import { Check, ChevronDown, CloudSnow, Moon, Snowflake, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  isWinterTheme,
  useCFTheme,
  type CFTheme,
} from "@/context/CodeforcesThemeContext";
import { cn } from "@/lib/utils";

const THEME_OPTIONS: {
  id: CFTheme;
  label: string;
  subtitle: string;
  Icon: typeof Snowflake;
  tint: string;
  swatchBg: string;
  swatchAccent: string;
}[] = [
  {
    id: "winter",
    label: "Winter Camp",
    subtitle: "Ukiyo-e parchment",
    Icon: Snowflake,
    tint: "text-[#3c6e8c]",
    swatchBg: "#faf6ec",
    swatchAccent: "#4b84a6",
  },
  {
    id: "arctic",
    label: "Arctic Night",
    subtitle: "Dark frosted ice",
    Icon: CloudSnow,
    tint: "text-cyan-300",
    swatchBg: "#0b1929",
    swatchAccent: "#38bdf8",
  },
  {
    id: "dark",
    label: "Dark",
    subtitle: "Codeforces dark",
    Icon: Sun,
    tint: "text-amber-500 dark:text-amber-400",
    swatchBg: "#121214",
    swatchAccent: "#0ea5e9",
  },
  {
    id: "classic",
    label: "Classic",
    subtitle: "Codeforces light",
    Icon: Moon,
    tint: "text-sky-600 dark:text-sky-400",
    swatchBg: "#f7f7f7",
    swatchAccent: "#0000ee",
  },
];

export function ThemeToggle({ className, ...props }: React.ComponentProps<typeof Button>) {
  const { theme, setTheme, snowEnabled, toggleSnow } = useCFTheme();
  const [open, setOpen] = useState(false);

  const active = THEME_OPTIONS.find((opt) => opt.id === theme) ?? THEME_OPTIONS[0];
  const ActiveIcon = active.Icon;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="relative inline-flex">
      <Button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={`Theme: ${active.label} — click to switch`}
        aria-label={`Theme: ${active.label}. Open theme menu.`}
        aria-haspopup="menu"
        aria-expanded={open}
        {...props}
        className={cn(
          "inline-flex h-7 w-auto cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold text-gray-700 transition-colors dark:text-gray-200",
          className
        )}
      >
        <ActiveIcon className={cn("h-3.5 w-3.5 shrink-0", active.tint)} />
        <span className="hidden sm:inline">{active.label}</span>
        <ChevronDown
          className={cn(
            "h-3 w-3 shrink-0 opacity-60 transition-transform duration-150",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </Button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-[90]"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div
            role="menu"
            aria-label="Choose theme"
            className="winter-popover absolute right-0 top-full z-[100] mt-1.5 w-64 rounded-xl border border-gray-300 bg-white p-2 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
          >
            <div className="px-2 pb-1.5 pt-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Appearance
            </div>

            <div className="space-y-1">
              {THEME_OPTIONS.map((option) => {
                const Icon = option.Icon;
                const selected = theme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={() => {
                      setTheme(option.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2.5 rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                      selected
                        ? "bg-sky-50 font-bold text-sky-800 ring-1 ring-sky-300 dark:bg-sky-950/50 dark:text-cyan-200 dark:ring-cyan-500/40"
                        : "text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-zinc-800"
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-gray-300/80 dark:border-zinc-700"
                        style={{ backgroundColor: option.swatchBg }}
                      >
                        <Icon className="h-3.5 w-3.5" style={{ color: option.swatchAccent }} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate leading-tight">{option.label}</span>
                        <span className="block truncate text-[10px] font-normal text-gray-500 dark:text-gray-400">
                          {option.subtitle}
                        </span>
                      </span>
                    </span>
                    {selected && <Check className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-cyan-300" />}
                  </button>
                );
              })}
            </div>

            {isWinterTheme(theme) && (
              <div className="mt-2 border-t border-gray-200 pt-2 dark:border-zinc-800">
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={snowEnabled}
                  onClick={toggleSnow}
                  className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-zinc-800"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Snowflake className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300" />
                    <span>Falling snow</span>
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 font-mono text-[10px] font-bold",
                      snowEnabled
                        ? "bg-sky-100 text-sky-700 dark:bg-cyan-950 dark:text-cyan-300"
                        : "bg-gray-200 text-gray-500 dark:bg-zinc-800 dark:text-gray-400"
                    )}
                  >
                    {snowEnabled ? "ON" : "OFF"}
                  </span>
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
