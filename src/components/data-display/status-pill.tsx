// src/components/data-display/status-pill.tsx
import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

// The only accents the design system allows: sky + teal (brand), amber (gold
// accent), emerald (accepted), red (destructive), neutral (no status).
export type PillColor = "emerald" | "sky" | "teal" | "amber" | "red" | "neutral";

export interface StatusPillProps {
  color?: PillColor;
  tone?: "tinted" | "translucent" | "solid";
  uppercase?: boolean;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

// Static maps: Tailwind JIT cannot see dynamically composed class strings.
const tinted: Record<PillColor, string> = {
  emerald:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300/40",
  sky: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border-sky-300/40",
  teal: "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border-teal-300/40",
  amber:
    "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300/40",
  red: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300 border-red-300/40",
  neutral: "bg-gray-100 text-gray-700 dark:bg-zinc-950/60 dark:text-zinc-300 border-gray-300/40",
};

const translucent: Record<PillColor, string> = {
  emerald: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 winter:text-emerald-800 dark:text-emerald-400",
  sky: "bg-sky-500/10 text-sky-700 border-sky-500/20 dark:text-sky-400",
  teal: "bg-teal-500/10 text-teal-700 border-teal-500/20 dark:text-teal-400",
  amber: "bg-amber-500/10 text-amber-700 border-amber-500/20 winter:text-amber-800 dark:text-amber-400",
  red: "bg-red-500/10 text-red-700 border-red-500/20 dark:text-red-400",
  neutral: "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:text-zinc-400",
};

const solid: Record<PillColor, string> = {
  emerald: "bg-emerald-600 text-white",
  sky: "bg-sky-600 text-white",
  teal: "bg-teal-600 text-white",
  amber: "bg-amber-600 text-white",
  red: "bg-red-600 text-white",
  neutral: "bg-gray-600 text-white",
};

const toneStyles = { tinted, translucent, solid };

export function StatusPill({
  color = "neutral",
  tone = "tinted",
  uppercase,
  icon,
  children,
  className,
}: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold",
        toneStyles[tone][color],
        uppercase && "uppercase",
        className
      )}
    >
      {icon}
      {children}
    </span>
  );
}
