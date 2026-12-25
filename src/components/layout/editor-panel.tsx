// src/components/layout/editor-panel.tsx
import { type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type EditorAccent = "amber" | "teal" | "sky";

export interface EditorPanelProps {
  title: string;
  accent?: EditorAccent;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

const accentBorder: Record<EditorAccent, string> = {
  amber: "border-amber-300 dark:border-amber-800",
  teal: "border-teal-300 dark:border-teal-800",
  sky: "border-sky-300 dark:border-sky-800",
};

export function EditorPanel({
  title,
  accent = "sky",
  onClose,
  children,
  className,
}: EditorPanelProps) {
  return (
    <div
      className={cn(
        "space-y-4 rounded-xl border bg-white p-5 shadow-sm dark:bg-zinc-900",
        accentBorder[accent],
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-gray-200 pb-2.5 dark:border-zinc-800">
        <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">{title}</h3>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close editor"
          className="h-6 w-6 text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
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
        className="border-gray-300 text-gray-600 dark:border-zinc-700 dark:text-gray-300"
      >
        {cancelLabel}
      </Button>
      <Button type="submit" variant="primaryBlue" size="sm" disabled={busy}>
        {submitLabel}
      </Button>
    </div>
  );
}
