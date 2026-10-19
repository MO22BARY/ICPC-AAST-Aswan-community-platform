// src/components/forms/form.tsx
import * as React from "react";
import { type FormHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface FormProps extends FormHTMLAttributes<HTMLFormElement> {}

/** Plain form wrapper so no page or manager writes a raw <form> tag. Layout lives in `className`. */
export const Form = React.forwardRef<HTMLFormElement, FormProps>(
  ({ className, children, ...props }, ref) => (
    <form ref={ref} className={cn(className)} {...props}>
      {children}
    </form>
  )
);
Form.displayName = "Form";
