// src/components/forms/password-input.tsx
"use client";

import { forwardRef, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

export type PasswordInputProps = InputHTMLAttributes<HTMLInputElement>;

/** Password field with a reveal toggle. Spreads native input props so
 *  `react-hook-form`'s `register()` works unchanged. */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ className, ...props }, ref) {
    const [visible, setVisible] = useState(false);

    return (
      <div className="relative">
        <Input
          ref={ref}
          {...props}
          type={visible ? "text" : "password"}
          className={cn("pr-12 sm:pr-8", className)}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          title={visible ? "Hide password" : "Show password"}
          className="absolute right-0 top-0 flex h-full w-11 items-center justify-center text-muted-foreground hover:text-foreground sm:right-2 sm:top-1/2 sm:h-auto sm:w-auto sm:-translate-y-1/2"
        >
          {visible ? (
            <Eye className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          ) : (
            <EyeOff className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          )}
        </button>
      </div>
    );
  }
);
