// src/components/codeforces/ThemeToggle.tsx
"use client";

import React from "react";
import { Gamepad2, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCFTheme } from "@/context/CodeforcesThemeContext";
import { cn } from "@/lib/utils";

/**
 * The one theme control, shared by the dashboard navbar and the public shell.
 * The glyph is the theme you are already in and one click walks to the next, so
 * the title names where it goes rather than claiming a two-way toggle.
 */
const GLYPH = {
  classic: { Icon: Moon, tint: "text-sky-600 dark:text-sky-400", label: "Classic light", next: "Dark" },
  dark: { Icon: Sun, tint: "text-amber-500 dark:text-amber-400", label: "Dark", next: "Pixel Art" },
  // text-primary is Pixel Art's own gold, so the glyph is themed, not coloured.
  pixel: { Icon: Gamepad2, tint: "text-primary", label: "Pixel Art", next: "Classic light" },
} as const;

export function ThemeToggle({ className, ...props }: React.ComponentProps<typeof Button>) {
  const { theme, toggleTheme } = useCFTheme();
  const { Icon, tint, label, next } = GLYPH[theme];

  return (
    <Button
      onClick={toggleTheme}
      title={`Theme: ${label} — click for ${next}`}
      aria-label={`Theme: ${label}. Click for ${next}.`}
      {...props}
      className={cn(
        "h-auto w-auto cursor-pointer rounded p-1.5 text-gray-700 dark:text-gray-200",
        className
      )}
    >
      <Icon className={cn("h-3.5 w-3.5", tint)} />
    </Button>
  );
}
