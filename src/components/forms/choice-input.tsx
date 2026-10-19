// src/components/forms/choice-input.tsx
"use client";

import * as React from "react";
import { type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface ChoiceInputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Text shown beside the control. Omit for a bare control. */
  label?: ReactNode;
  /** Classes for the control itself (size + accent colour). */
  controlClassName?: string;
  labelClassName?: string;
  wrapperClassName?: string;
}

/** Checkbox / radio input with an optional label, wrapping a native control so `register()` spreads work. */
export const ChoiceInput = React.forwardRef<HTMLInputElement, ChoiceInputProps>(
  (
    {
      type = "checkbox",
      label,
      controlClassName,
      labelClassName,
      wrapperClassName,
      className,
      id,
      ...props
    },
    ref
  ) => {
    const input = (
      <input
        ref={ref}
        id={id}
        type={type}
        className={cn("cursor-pointer", controlClassName, className)}
        {...props}
      />
    );

    if (!label) return input;

    return (
      <label
        htmlFor={id}
        className={cn("flex cursor-pointer select-none items-center gap-1.5", wrapperClassName)}
      >
        {input}
        <span className={cn(labelClassName)}>{label}</span>
      </label>
    );
  }
);
ChoiceInput.displayName = "ChoiceInput";
