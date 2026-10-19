// src/components/data-display/stat-card.tsx
import { type ReactNode } from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatAccent = "amber" | "violet" | "teal" | "sky" | "emerald" | "slate";

export interface StatCardProps {
  icon?: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Renders after the label (e.g. a rank or status pill). */
  labelTrailing?: ReactNode;
  /** Renders under the value (e.g. a link or CTA). */
  action?: ReactNode;
  valueClassName?: string;
  accent?: StatAccent;
  variant?: "glass" | "gradient";
  className?: string;
}

const gradientSurface: Record<StatAccent, string> = {
  amber: "from-white to-amber-50/70 border-amber-200/70 dark:from-zinc-900 dark:to-amber-950/20",
  violet:
    "from-white to-violet-50/70 border-violet-200/70 dark:from-zinc-900 dark:to-violet-950/20",
  teal: "from-white to-teal-50/70 border-teal-200/70 dark:from-zinc-900 dark:to-teal-950/20",
  sky: "from-white to-sky-50/70 border-sky-200/70 dark:from-zinc-900 dark:to-sky-950/20",
  emerald:
    "from-white to-emerald-50/70 border-emerald-200/70 dark:from-zinc-900 dark:to-emerald-950/20",
  slate: "from-white to-slate-50/70 border-slate-200/70 dark:from-zinc-900 dark:to-slate-950/20",
};

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  labelTrailing,
  action,
  valueClassName,
  accent = "slate",
  variant = "glass",
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "group rounded-2xl border p-4 shadow-sm",
        variant === "gradient" && `bg-gradient-to-br ${gradientSurface[accent]}`,
        variant === "glass" &&
          "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
        <span className="flex items-center gap-1.5">
          {Icon && <Icon className="h-3.5 w-3.5" />}
          {label}
        </span>
        {labelTrailing}
      </div>
      <div className={cn("mt-1 font-mono text-2xl font-black text-slate-900 dark:text-white", valueClassName)}>
        {value}
      </div>
      {hint && <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
