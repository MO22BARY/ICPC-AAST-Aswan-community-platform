"use client";

import { cn } from "@/lib/utils";

/** On or off, for something that takes effect as a whole. A list of choices keeps its checkboxes. */
export function Switch({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2",
        checked ? "bg-emerald-600" : "bg-gray-400 dark:bg-zinc-600"
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-[#fff] shadow transition-transform duration-200 ease-out motion-reduce:transition-none",
          checked && "translate-x-5"
        )}
      />
    </button>
  );
}
