// src/components/layout/roundbox.tsx
import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface RoundboxProps {
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
  className?: string;
}

/** Codeforces-style bordered panel with a grey title bar. */
export function Roundbox({ title, aside, children, bodyClassName, className }: RoundboxProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded border border-gray-300 bg-white transition-colors duration-300 ease-in-out dark:border-zinc-700 dark:bg-zinc-900",
        className
      )}
    >
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border-b border-gray-300 bg-gray-100 px-4 py-2.5 text-xs font-bold tracking-tight text-gray-900 transition-colors duration-300 ease-in-out dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-100 sm:text-sm",
          aside === undefined && "px-3 py-1.5 text-xs"
        )}
      >
        <span>{title}</span>
        {aside && (
          <span className="font-mono text-[11px] font-normal text-gray-500 dark:text-zinc-300">
            {aside}
          </span>
        )}
      </div>
      <div className={cn("p-5 text-xs sm:p-7", bodyClassName)}>{children}</div>
    </div>
  );
}
