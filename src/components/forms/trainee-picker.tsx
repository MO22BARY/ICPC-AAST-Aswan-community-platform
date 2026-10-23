// src/components/forms/trainee-picker.tsx
"use client";

import { useMemo, useState } from "react";
import { SearchInput } from "@/components/forms/search-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface TraineeOption {
  id: string;
  name: string;
  cfHandle?: string | null;
  group?: string;
  /** Trailing text on the row, e.g. the trainee's current XP. */
  detail?: string;
}

interface TraineePickerProps {
  trainees: TraineeOption[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}

const ALL_GROUPS = "__all__";

// The list is inline, not a dropdown, so an unfiltered 200-trainee roster would
// paint 200 buttons on mount. Typing narrows it far below this before most
// people need the rest.
const MAX_SHOWN = 60;

/**
 * Trainee chooser for rosters too long to scan: typing filters the list shown
 * right below the search box, and a click picks. The group filter hides itself
 * when the roster only has one group.
 */
export function TraineePicker({
  trainees,
  value,
  onChange,
  placeholder = "Search name or handle",
  disabled,
  size = "md",
  className,
}: TraineePickerProps) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState(ALL_GROUPS);

  const groups = useMemo(() => {
    const names = new Set(
      trainees.map((t) => t.group).filter((name): name is string => !!name)
    );
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [trainees]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trainees.filter(
      (t) =>
        (group === ALL_GROUPS || t.group === group) &&
        (!q ||
          t.name.toLowerCase().includes(q) ||
          (t.cfHandle ?? "").toLowerCase().includes(q))
    );
  }, [trainees, query, group]);

  const selected = trainees.find((t) => t.id === value) || null;
  const shown = matches.slice(0, MAX_SHOWN);
  const triggerHeight = size === "sm" ? "h-8 text-xs" : "h-9 text-xs";

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder={placeholder}
          className="min-w-[170px] flex-1"
          inputClassName={triggerHeight}
        />

        {groups.length > 1 && (
          <Select value={group} onValueChange={setGroup} disabled={disabled}>
            <SelectTrigger className={cn("w-[132px] shrink-0", triggerHeight)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_GROUPS}>All groups</SelectItem>
              {groups.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {selected && !matches.includes(selected) && (
        <p className="text-[11px] text-gray-500 dark:text-zinc-400">
          Selected: {selected.name}
          {selected.detail ? ` — ${selected.detail}` : ""}
        </p>
      )}

      <div
        role="listbox"
        aria-label="Trainees"
        className="max-h-56 overflow-y-auto rounded-md border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      >
        {matches.length === 0 ? (
          <p className="px-2 py-2 text-xs text-gray-400 dark:text-zinc-500">
            No trainee matches
          </p>
        ) : (
          <>
            {shown.map((t) => (
              <button
                key={t.id}
                type="button"
                role="option"
                aria-selected={t.id === value}
                disabled={disabled}
                onClick={() => onChange(t.id)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-xs hover:bg-gray-50 dark:hover:bg-zinc-800",
                  t.id === value
                    ? "bg-sky-50 font-bold text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
                    : "text-gray-700 dark:text-zinc-300"
                )}
              >
                <span className="truncate">
                  {t.name}
                  {t.cfHandle ? ` (@${t.cfHandle})` : ""}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-gray-400 dark:text-zinc-500">
                  {[t.group, t.detail].filter(Boolean).join(" • ")}
                </span>
              </button>
            ))}
            {matches.length > shown.length && (
              <p className="px-2 py-1.5 text-[11px] text-gray-400 dark:text-zinc-500">
                {matches.length - shown.length} more — keep typing to narrow the list
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
