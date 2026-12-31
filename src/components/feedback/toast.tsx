// src/components/feedback/toast.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastVariant = "success" | "error" | "info";

export interface ToastProps {
  variant: ToastVariant;
  onDismiss: () => void;
  /** Text only: a new element each render would restart the clock and never leave. */
  children: string;
  /** One thing to do about it, such as taking it back. */
  action?: { label: string; onClick: () => void };
}

/** An error has something to read and act on, so it stays long enough to look up. */
const VISIBLE_MS: Record<ToastVariant, number> = { success: 2000, info: 2000, error: 6000 };
/** A long message needs the time to read it. */
const READING_MS_PER_LETTER = 50;
/** A way back has to stay long enough to be reached. */
const ACTION_MS = 7000;

const LOOK = {
  success: { Icon: CheckCircle2, tone: "text-emerald-600 dark:text-emerald-400" },
  error: { Icon: AlertCircle, tone: "text-red-600 dark:text-red-400" },
  info: { Icon: Info, tone: "text-sky-600 dark:text-sky-400" },
} as const;

/**
 * The outcome of something the viewer just did. It floats, so it is seen wherever the
 * page is scrolled, and it leaves by itself; pointing at it holds it in place.
 */
export function Toast({ variant, onDismiss, children, action }: ToastProps) {
  const [mounted, setMounted] = useState(false);
  const [held, setHeld] = useState(false);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;

  useEffect(() => setMounted(true), []);

  const hasAction = action !== undefined;
  // A new message starts the clock again even when the previous one is still up.
  useEffect(() => {
    if (held) return;
    const visible = Math.max(
      VISIBLE_MS[variant],
      children.length * READING_MS_PER_LETTER,
      hasAction ? ACTION_MS : 0
    );
    const timer = setTimeout(() => dismiss.current(), visible);
    return () => clearTimeout(timer);
  }, [variant, children, held, hasAction]);

  if (!mounted) return null;
  const { Icon, tone } = LOOK[variant];

  return createPortal(
    <div
      data-toast
      role={variant === "error" ? "alert" : "status"}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      // An open dialog turns the pointer off for everything outside it.
      className="winter-popover pointer-events-auto fixed inset-x-4 bottom-4 z-[110] flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-3.5 shadow-xl animate-in fade-in slide-in-from-bottom-3 duration-200 motion-reduce:animate-none dark:border-zinc-700 dark:bg-zinc-900 sm:inset-x-0 sm:bottom-6 sm:mx-auto sm:w-[22rem]"
    >
      <Icon className={cn("mt-px h-4 w-4 shrink-0", tone)} aria-hidden="true" />
      <div className="min-w-0 flex-1 break-words text-[13px] font-medium leading-snug text-gray-800 dark:text-gray-100">
        {children}
      </div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="-my-0.5 shrink-0 rounded px-1.5 py-0.5 text-[13px] font-bold text-sky-700 hover:bg-sky-500/10 dark:text-sky-300"
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="-m-1 shrink-0 rounded p-1 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>,
    document.body
  );
}
