// src/components/data-display/sync-button.tsx
"use client";

import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, type ButtonProps } from "@/components/ui/button";

export interface SyncButtonProps {
  onClick: () => void;
  busy: boolean;
  disabled?: boolean;
  label?: string;
  busyLabel?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}

export function SyncButton({
  onClick,
  busy,
  disabled = false,
  label = "Sync Solves",
  busyLabel = "Syncing...",
  variant = "primaryBlue",
  size = "sm",
  className,
}: SyncButtonProps) {
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={onClick}
      disabled={busy || disabled}
      className={cn("font-bold", className)}
    >
      <RefreshCw className={cn("h-3.5 w-3.5", busy && "animate-spin")} />
      {busy ? busyLabel : label}
    </Button>
  );
}
