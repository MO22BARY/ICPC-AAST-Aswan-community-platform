// src/components/feedback/alert-banner.tsx
"use client";

import { type ReactNode } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type AlertBannerVariant = "success" | "error" | "info";

export interface AlertBannerProps {
  variant: AlertBannerVariant;
  children: ReactNode;
  className?: string;
}

const variantStyles: Record<AlertBannerVariant, string> = {
  success:
    "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300",
  error:
    "bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300",
  info: "bg-sky-50 dark:bg-sky-950/40 border-sky-300 dark:border-sky-800 text-sky-800 dark:text-sky-300",
};

/** A standing note that belongs to its place on the page. For the outcome of a click use `Toast`. */
export function AlertBanner({ variant, children, className }: AlertBannerProps) {
  const Icon = variant === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-center gap-2 rounded-md border p-3 font-mono text-xs",
        variantStyles[variant],
        className
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
