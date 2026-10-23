// src/components/layout/cf-two-column.tsx
"use client";

import { type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMobilePanels } from "@/components/layout/mobile-panels";
import { cn } from "@/lib/utils";

export interface CfTwoColumnProps {
  main: ReactNode;
  sidebar: ReactNode;
}

/**
 * Codeforces 75/25 stream + right sidebar split. Below lg there is no column to
 * hold the sidebar, so the same instance — one mount, one set of fetches — opens
 * full-screen from the header's three dots instead.
 */
export function CfTwoColumn({ main, sidebar }: CfTwoColumnProps) {
  const { open, close } = useMobilePanels();
  const drawerOpen = open === "sidebar";

  return (
    <div className="flex flex-col gap-5 lg:flex-row">
      <section className="min-w-0 flex-1">{main}</section>

      <aside
        className={cn(
          "shrink-0 lg:w-[280px] xl:w-[310px]",
          drawerOpen
            ? "fixed inset-0 z-50 overflow-y-auto bg-gray-50 p-3 dark:bg-zinc-900 lg:static lg:overflow-visible lg:bg-transparent lg:p-0 dark:lg:bg-transparent"
            : "hidden lg:block"
        )}
      >
        {drawerOpen && (
          <div className="mb-2 flex items-center justify-between lg:hidden">
            <span className="text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Community
            </span>
            <Button
              onClick={close}
              variant="ghost"
              size="icon"
              aria-label="Close community sidebar"
              className="h-8 w-8 rounded border border-gray-300 bg-white text-gray-700 hover:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-200 dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        {sidebar}
      </aside>
    </div>
  );
}
