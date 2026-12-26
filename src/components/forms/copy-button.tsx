// src/components/forms/copy-button.tsx
"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

const SAYS = { copied: "Copied!", refused: "Select it and copy" };

/** Copies `text`. Some browsers refuse, so the text itself stays on the page, ready to be selected. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [outcome, setOutcome] = useState<keyof typeof SAYS | null>(null);

  useEffect(() => {
    if (!outcome) return;
    const timer = setTimeout(() => setOutcome(null), 2000);
    return () => clearTimeout(timer);
  }, [outcome]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setOutcome("copied");
    } catch {
      setOutcome("refused");
    }
  };

  const Icon = outcome === "copied" ? Check : Copy;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={copy}
      className="h-7 shrink-0 gap-1.5 font-mono text-[11px] font-bold"
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span aria-live="polite">{outcome ? SAYS[outcome] : label}</span>
    </Button>
  );
}
