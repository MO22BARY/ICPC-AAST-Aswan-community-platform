// src/components/feedback/empty-state.tsx
import { type ReactNode } from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  hint?: string;
  className?: string;
  /** What to do about it, such as a "Try again" button. */
  children?: ReactNode;
}

export function EmptyState({ icon: Icon, title, hint, className, children }: EmptyStateProps) {
  return (
    <div className={cn("space-y-2 p-8 text-center text-xs text-gray-500 dark:text-gray-400", className)}>
      {Icon && <Icon className="mx-auto h-8 w-8 opacity-50" />}
      <p className="font-semibold">{title}</p>
      {hint && <p className="text-[11px] font-normal opacity-80">{hint}</p>}
      {children}
    </div>
  );
}

export interface TableEmptyRowProps {
  colSpan: number;
  children: ReactNode;
  className?: string;
}

export function TableEmptyRow({ colSpan, children, className }: TableEmptyRowProps) {
  return (
    <tr>
      <td colSpan={colSpan} className={cn("p-8 text-center text-xs text-muted-foreground", className)}>
        {children}
      </td>
    </tr>
  );
}
