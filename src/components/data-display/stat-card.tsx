// src/components/data-display/stat-card.tsx
import { type ReactNode } from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatAccent = "amber" | "teal" | "sky" | "emerald" | "neutral";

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
  className?: string;
}

const accentIcon: Record<StatAccent, string> = {
  amber: "text-amber-500",
  teal: "text-teal-500",
  sky: "text-sky-500",
  emerald: "text-emerald-500",
  neutral: "text-gray-500 dark:text-gray-400",
};

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  labelTrailing,
  action,
  valueClassName,
  accent = "neutral",
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-lg border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">
        <span className="flex items-center gap-1.5">
          {Icon && <Icon className={cn("h-3.5 w-3.5", accentIcon[accent])} />}
          {label}
        </span>
        {labelTrailing}
      </div>
      <div
        className={cn(
          "mt-1 font-mono text-2xl font-bold text-gray-900 dark:text-gray-100",
          valueClassName
        )}
      >
        {value}
      </div>
      {hint && <p className="mt-0.5 text-[11px] text-gray-500">{hint}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
