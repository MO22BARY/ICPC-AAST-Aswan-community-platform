// src/components/ui/field-label-context.ts
"use client";

import { createContext, useContext } from "react";

export interface FieldLabelRefs {
  labelId?: string;
  describedBy?: string;
}

// A `<label for>` can only point at a labelable element. Radix comboboxes render
// a <button>, so they read these ids from context and set aria-labelledby
// instead — otherwise their visible label would never be announced.
export const FieldLabelContext = createContext<FieldLabelRefs>({});

export function useFieldLabelRefs() {
  return useContext(FieldLabelContext);
}
