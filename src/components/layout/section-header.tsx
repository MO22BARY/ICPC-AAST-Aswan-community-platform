// src/components/layout/section-header.tsx
import { type ReactNode } from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SectionHeaderProps {
  title: ReactNode;
  /** This title is the page's own, for a page that has no other. */
  isPage?: boolean;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  className?: string;
}

export function SectionHeader({ title, isPage, subtitle, icon: Icon, actions, className }: SectionHeaderProps) {
  const Title = isPage ? "h1" : "h2";
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3", className)}>
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300">
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <Title className="text-base font-bold leading-tight text-gray-900 dark:text-gray-100">{title}</Title>
          {subtitle && (
            <p className="mt-0.5 text-xs leading-snug text-gray-500 dark:text-gray-400">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
