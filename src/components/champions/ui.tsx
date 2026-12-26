// src/components/champions/ui.tsx
// The pieces every cup screen is made of, so they all look and speak alike.
"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ChampionsAction = { action: string } & Record<string, unknown>;
export type RunAction = (body: ChampionsAction) => Promise<void>;

export const primaryButton =
  "rounded-full bg-cup-main px-5 font-bold text-cup-on-main shadow-[0_8px_18px_-12px_rgb(var(--cup-main))] hover:bg-cup-main/85 hover:text-cup-on-main";
export const quietButton =
  "rounded-full bg-cup-tint px-4 font-semibold text-cup-ink hover:bg-cup-press hover:text-cup-ink";
export const goldButton =
  "rounded-full bg-amber-300 px-5 font-bold text-[#04150c] shadow-[0_8px_18px_-12px_#b7791f] hover:bg-amber-200 hover:text-[#04150c]";
export const iconButton =
  "h-9 w-9 shrink-0 rounded-full text-cup-ink hover:bg-cup-press hover:text-cup-ink";

/** A sheet on the table. Its edge is a shadow: the winter themes repaint borders. */
export const panel =
  "rounded-2xl bg-cup-paper shadow-[inset_0_0_0_1px_rgb(var(--cup-line)),0_16px_30px_-24px_rgba(20,50,60,0.7)]";

/** The winter themes force their own colours on every field; this outranks them. */
export const field =
  "[&&&&&]:!border-cup-line [&&&&&]:!bg-cup-tint font-semibold [&&&&&]:!text-cup-ink placeholder:text-cup-soft focus-visible:ring-2 focus-visible:ring-cup-main";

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
        <h2 className="text-lg font-bold leading-tight text-cup-ink sm:text-xl">{title}</h2>
        {note && <p className="mt-1 text-sm text-cup-soft">{note}</p>}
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
          ? "bg-amber-300/30 text-cup-gold"
          : tone === "good"
            ? "bg-cup-glow text-cup-main"
            : "bg-cup-tint text-cup-soft"
      )}
    >
      {tone === "live" && (
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500 motion-safe:animate-pulse" />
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
