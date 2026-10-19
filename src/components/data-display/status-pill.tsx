// src/components/data-display/status-pill.tsx
import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type PillColor =
  | "emerald"
  | "sky"
  | "teal"
  | "violet"
  | "purple"
  | "amber"
  | "blue"
  | "red"
  | "green"
  | "slate";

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
  violet:
    "bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300 border-violet-300/40",
  purple:
    "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-300/40",
  amber:
    "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300/40",
  blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-300/40",
  red: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300 border-red-300/40",
  green:
    "bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300 border-green-300/40",
  slate:
    "bg-slate-100 text-slate-700 dark:bg-slate-950/60 dark:text-slate-300 border-slate-300/40",
};

const translucent: Record<PillColor, string> = {
  emerald: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400",
  sky: "bg-sky-500/10 text-sky-600 border-sky-500/20 dark:text-sky-400",
  teal: "bg-teal-500/10 text-teal-600 border-teal-500/20 dark:text-teal-400",
  violet: "bg-violet-500/10 text-violet-600 border-violet-500/20 dark:text-violet-400",
  purple: "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:text-purple-400",
  amber: "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400",
  blue: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:text-blue-400",
  red: "bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400",
  green: "bg-green-500/10 text-green-600 border-green-500/20 dark:text-green-400",
  slate: "bg-slate-500/10 text-slate-600 border-slate-500/20 dark:text-slate-400",
};

const solid: Record<PillColor, string> = {
  emerald: "bg-emerald-600 text-white",
  sky: "bg-sky-600 text-white",
  teal: "bg-teal-600 text-white",
  violet: "bg-violet-600 text-white",
  purple: "bg-purple-600 text-white",
  amber: "bg-amber-600 text-white",
  blue: "bg-blue-600 text-white",
  red: "bg-red-600 text-white",
  green: "bg-green-600 text-white",
  slate: "bg-slate-600 text-white",
};

const toneStyles = { tinted, translucent, solid };

export function StatusPill({
  color = "slate",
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
