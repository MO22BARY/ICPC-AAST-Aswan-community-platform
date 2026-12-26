// src/components/champions/ui.tsx
// The pieces every cup screen is made of, so they all look and speak alike.
"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ChampionsAction = { action: string } & Record<string, unknown>;
export type RunAction = (body: ChampionsAction) => Promise<void>;

export const primaryButton =
  "rounded-full bg-emerald-300 px-5 font-bold text-[#04150c] shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_6px_18px_-8px_rgba(110,231,183,0.8)] hover:bg-emerald-200";
export const quietButton =
  "rounded-full bg-white/10 px-4 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] hover:bg-white/20 hover:text-white";
export const goldButton =
  "rounded-full bg-amber-300 px-5 font-bold text-[#04150c] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_6px_18px_-8px_rgba(252,211,77,0.8)] hover:bg-amber-200";
export const iconButton = "h-9 w-9 shrink-0 rounded-full text-white hover:bg-white/15 hover:text-white";

/** A raised surface. Its edge is a shadow: the winter themes repaint borders. */
export const panel = "rounded-2xl bg-white/[0.055] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]";

/** The winter themes force their own colours on every field; this outranks them. */
export const field =
  "[&&&&&]:!border-white/20 [&&&&&]:!bg-[#0f2a1d] font-semibold [&&&&&]:!text-white placeholder:text-zinc-400 focus-visible:ring-2 focus-visible:ring-emerald-300";

export function SectionHead({
  title,
  note,
  children,
}: {
  title: string;
  note?: React.ReactNode;
  /** What can be done here, at the end of the line. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h2 className="text-lg font-bold leading-tight text-white sm:text-xl">{title}</h2>
        {note && <p className="mt-1 text-sm text-zinc-300">{note}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** A small word on a small surface: a round, a topic, a state. */
export function Tag({ tone = "quiet", children }: { tone?: "quiet" | "live" | "good"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-bold",
        tone === "live"
          ? "bg-amber-300/15 text-amber-200"
          : tone === "good"
            ? "bg-emerald-300/15 text-emerald-200"
            : "bg-white/10 text-zinc-200"
      )}
    >
      {tone === "live" && (
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-300 motion-safe:animate-pulse" />
      )}
      {children}
    </span>
  );
}

/** A button for something that cannot be taken back: the first press only asks. */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
  className = quietButton,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button type="button" variant="ghost" className={className} disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }
  return (
    <span className="flex flex-wrap gap-2">
      <Button
        type="button"
        autoFocus
        className={goldButton}
        disabled={disabled}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
      <Button type="button" variant="ghost" className={quietButton} onClick={() => setAsking(false)}>
        Back
      </Button>
    </span>
  );
}
