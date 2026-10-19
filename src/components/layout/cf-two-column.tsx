// src/components/layout/cf-two-column.tsx
import { type ReactNode } from "react";

export interface CfTwoColumnProps {
  main: ReactNode;
  sidebar: ReactNode;
}

/** Codeforces 75/25 stream + right sidebar split. */
export function CfTwoColumn({ main, sidebar }: CfTwoColumnProps) {
  return (
    <div className="flex flex-col gap-5 lg:flex-row">
      <section className="min-w-0 flex-1">{main}</section>
      <aside className="w-full shrink-0 lg:w-[280px] xl:w-[310px]">{sidebar}</aside>
    </div>
  );
}
