// src/components/forms/segmented-toggle.tsx
"use client";

import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  /** Overrides the group's active styling for this option (e.g. a per-mode accent color). */
  activeClassName?: string;
  /** Overrides the group's inactive styling for this option. */
  inactiveClassName?: string;
}

export interface SegmentedToggleProps<T> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** "tinted" = grey inactive pills (level filters); "outlined" = bordered inactive pills (mode selectors). */
  tone?: "tinted" | "outlined";
  activeClassName?: string;
  /** Replaces the tone's inactive look, e.g. a transparent tab pill that only fills on hover. */
  inactiveClassName?: string;
  /** Extra classes merged into every pill, for strips with their own geometry. */
  pillClassName?: string;
  ariaLabel?: string;
  className?: string;
}

const inactive = {
  tinted:
    "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-zinc-800 dark:text-gray-300 dark:hover:bg-zinc-700",
  outlined:
    "border border-gray-300 bg-white text-gray-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-400",
};

export function SegmentedToggle<T>({
  options,
  value,
  onChange,
  tone = "tinted",
  activeClassName = "bg-blue-600 text-white shadow-2xs",
  inactiveClassName,
  pillClassName,
  ariaLabel,
  className,
}: SegmentedToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn("flex flex-wrap items-center gap-1.5 text-xs", className)}
    >
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex cursor-pointer items-center gap-1.5 rounded px-3 py-1 font-bold transition-[color,background-color,border-color,box-shadow]",
              pillClassName,
              isActive
                ? option.activeClassName ?? activeClassName
                : option.inactiveClassName ?? inactiveClassName ?? inactive[tone]
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
