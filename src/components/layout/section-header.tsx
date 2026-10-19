// src/components/layout/section-header.tsx
import { type ReactNode } from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SectionHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  iconClassName?: string;
  actions?: ReactNode;
  variant?: "bar" | "page";
  className?: string;
}

export function SectionHeader({
  title,
  subtitle,
  icon: Icon,
  iconClassName,
  actions,
  variant = "bar",
  className,
}: SectionHeaderProps) {
  if (variant === "bar") {
    return (
      <div className={cn("flex items-center justify-between gap-2 py-1", className)}>
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-gray-100">
          {Icon && <Icon className="h-4 w-4" />}
          {title}
        </h2>
        {actions}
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
      <div className="flex items-center gap-3">
        {Icon && (
          <span
            className={cn(
              "rounded-lg bg-sky-100 p-2 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
              iconClassName
            )}
          >
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 sm:text-xl">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
