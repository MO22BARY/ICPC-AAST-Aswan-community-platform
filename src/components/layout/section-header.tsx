// src/components/layout/section-header.tsx
import { type ReactNode } from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SectionHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  variant?: "bar" | "page";
  className?: string;
}

export function SectionHeader({
  title,
  subtitle,
  icon: Icon,
  actions,
  variant = "bar",
  className,
}: SectionHeaderProps) {
  if (variant === "bar") {
    return (
      <div className={cn("flex flex-wrap items-center justify-between gap-3", className)}>
        <div className="flex min-w-0 items-center gap-3">
          {Icon && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300">
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-tight text-gray-900 dark:text-gray-100">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-xs leading-snug text-gray-500 dark:text-gray-400">{subtitle}</p>
            )}
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="flex items-center gap-2.5">
        {Icon && <Icon className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />}
        <div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 sm:text-xl">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
