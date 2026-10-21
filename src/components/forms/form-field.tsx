// src/components/forms/form-field.tsx
import {
  Children,
  cloneElement,
  isValidElement,
  useId,
  type ReactElement,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { FieldLabelContext } from "@/components/ui/field-label-context";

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

/** The `id` of the first control in the slot, if it already carries one. */
function existingControlId(children: ReactNode): string | undefined {
  for (const child of Children.toArray(children)) {
    if (isValidElement(child)) {
      const id = (child.props as { id?: unknown }).id;
      return typeof id === "string" ? id : undefined;
    }
  }
  return undefined;
}

/** Give the first control an id, and point the error text at it for screen readers. */
function decorateControl(
  children: ReactNode,
  id: string,
  errorId: string | undefined
): ReactNode {
  let decorated = false;
  return Children.map(children, (child) => {
    if (decorated || !isValidElement(child)) return child;
    decorated = true;
    return cloneElement(child as ReactElement<Record<string, unknown>>, {
      id,
      ...(errorId
        ? { "aria-invalid": true, "aria-describedby": errorId }
        : null),
    });
  });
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
  // Almost no call site passes `htmlFor`, so the association is generated here
  // and every form inherits it.
  const generatedId = useId();
  const labelId = `${generatedId}-label`;
  const errorId = error ? `${generatedId}-error` : undefined;
  const childControlId = existingControlId(children);
  const controlId = htmlFor ?? childControlId ?? generatedId;
  const control =
    htmlFor === undefined && childControlId === undefined
      ? decorateControl(children, generatedId, errorId)
      : children;
  // Controls that render a <button> (Radix comboboxes) can't be targeted by
  // `for`, so they read the same ids from context.
  const fieldRefs = { labelId, describedBy: errorId };

  if (layout === "grid") {
    return (
      <div className={cn("grid grid-cols-1 items-center gap-2 sm:grid-cols-3", className)}>
        <Label
          id={labelId}
          htmlFor={controlId}
          className={cn(
            "text-xs font-bold text-gray-700 dark:text-gray-300 sm:pr-2 sm:text-right",
            labelClassName
          )}
        >
          {label}
        </Label>
        <div className="min-w-0 sm:col-span-2">
          <FieldLabelContext.Provider value={fieldRefs}>{control}</FieldLabelContext.Provider>
          {error && (
            <p id={errorId} className="mt-1 font-mono text-[11px] text-red-600">
              {error}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-1", className)}>
      <Label
        id={labelId}
        htmlFor={controlId}
        className={cn("font-semibold text-gray-700 dark:text-gray-300", labelClassName)}
      >
        {label}
      </Label>
      <FieldLabelContext.Provider value={fieldRefs}>{control}</FieldLabelContext.Provider>
      {hint && !error && <p className="text-[11px] text-gray-500 dark:text-gray-400">{hint}</p>}
      {error && (
        <p id={errorId} className="mt-1 font-mono text-[11px] text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
