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
      <div className={cn("flex flex-wrap items-center justify-between gap-2 py-1", className)}>
        <h2 className="flex items-center gap-2 whitespace-nowrap text-sm font-bold text-gray-900 dark:text-gray-100">
          {Icon && <Icon className="h-4 w-4 shrink-0" />}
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
