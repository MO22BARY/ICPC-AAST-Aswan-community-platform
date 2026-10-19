// src/components/forms/form-field.tsx
import { type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: ReactNode;
  labelClassName?: string;
  className?: string;
  /** "stacked" = label above control (admin forms); "grid" = 1/3 label + 2/3 control (CF-style auth forms). */
  layout?: "stacked" | "grid";
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  labelClassName,
  className,
  layout = "stacked",
  children,
}: FormFieldProps) {
  if (layout === "grid") {
    return (
      <div className={cn("grid grid-cols-1 items-center gap-2 sm:grid-cols-3", className)}>
        <Label
          htmlFor={htmlFor}
          className={cn(
            "text-xs font-bold text-gray-700 dark:text-gray-300 sm:pr-2 sm:text-right",
            labelClassName
          )}
        >
          {label}
        </Label>
        <div className="min-w-0 sm:col-span-2">
          {children}
          {error && <p className="mt-1 font-mono text-[11px] text-red-600">{error}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-1", className)}>
      <Label htmlFor={htmlFor} className={cn("font-semibold text-gray-700 dark:text-gray-300", labelClassName)}>
        {label}
      </Label>
      {children}
      {hint && !error && <p className="text-[11px] text-gray-500 dark:text-gray-400">{hint}</p>}
      {error && <p className="mt-1 font-mono text-[11px] text-red-600">{error}</p>}
    </div>
  );
}
