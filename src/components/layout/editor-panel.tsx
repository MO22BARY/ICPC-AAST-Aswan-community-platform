// src/components/layout/editor-panel.tsx
"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface EditorPanelProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

export function EditorPanel({
  title,
  onClose,
  children,
  className,
}: EditorPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // It opens above the list, so an edit started from a low row has to bring it into view.
  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);

  return (
    <div
      ref={panelRef}
      className={cn(
        "scroll-mt-4 space-y-4 rounded-2xl border border-gray-200 bg-gray-500/[0.06] p-4 dark:border-zinc-700 dark:bg-white/[0.04] sm:p-5",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">{title}</h3>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close editor"
          className="h-6 w-6 text-gray-500 dark:text-gray-400 dark:hover:text-accent-foreground"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
      {children}
    </div>
  );
}

export interface EditorActionsProps {
  onCancel: () => void;
  submitLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  className?: string;
}

export function EditorActions({
  onCancel,
  submitLabel = "Save",
  cancelLabel = "Cancel",
  busy,
  className,
}: EditorActionsProps) {
  return (
    <div className={cn("flex items-center justify-end gap-2 pt-1", className)}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onCancel}
        className="border-gray-300 text-gray-600 dark:border-zinc-700 dark:text-gray-300 dark:hover:text-accent-foreground"
      >
        {cancelLabel}
      </Button>
      <Button type="submit" variant="primaryBlue" size="sm" disabled={busy}>
        {submitLabel}
      </Button>
    </div>
  );
}
