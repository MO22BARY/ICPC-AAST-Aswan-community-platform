// src/components/forms/trainee-picker.tsx
"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Check, X } from "lucide-react";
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
  /** Set by `FormField`, whose label then names the search box. */
  id?: string;
  trainees: TraineeOption[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}

const ALL_GROUPS = "__all__";

// An unfiltered 200-trainee roster would paint 200 buttons each time it opens. Typing
// narrows it far below this before most people need the rest.
const MAX_SHOWN = 60;

/**
 * Trainee chooser for rosters too long to scan. The list opens under the search box
 * when it is entered, typing narrows it, and a click or Enter picks and closes it again.
 * The group filter hides itself when the roster only has one group.
 */
export function TraineePicker({
  id,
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
  const [open, setOpen] = useState(false);
  /** The row the arrows are on, which Enter picks. */
  const [marked, setMarked] = useState(0);
  const markedRow = useRef<HTMLButtonElement>(null);
  useEffect(() => markedRow.current?.scrollIntoView({ block: "nearest" }), [marked]);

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

  const pick = (traineeId: string) => {
    onChange(traineeId);
    setQuery("");
    setMarked(0);
    setOpen(false);
  };

  const handleKeys = (event: KeyboardEvent) => {
    if (!open || disabled || shown.length === 0) return;
    if (event.key === "Enter") pick(shown[marked].id);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setMarked((marked + (event.key === "ArrowDown" ? 1 : shown.length - 1)) % shown.length);
    }
  };

  return (
    <div
      className={cn("space-y-2", className)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          id={id}
          value={query}
          onChange={(next) => {
            setQuery(next);
            setMarked(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeys}
          placeholder={placeholder}
          className="min-w-[170px] flex-1"
          inputClassName={triggerHeight}
        />

        {groups.length > 1 && (
          <Select
            value={group}
            onValueChange={(next) => {
              setGroup(next);
              setMarked(0);
              setOpen(true);
            }}
            disabled={disabled}
          >
            <SelectTrigger aria-label="Group" className={cn("w-[132px] shrink-0", triggerHeight)}>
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

      {selected && !open && (
        <div className="flex items-center gap-2 rounded-md bg-sky-500/10 px-2.5 py-2 text-xs text-sky-900 dark:text-sky-100">
          <Check className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-300" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate font-bold">
            {selected.name}
            {selected.cfHandle ? ` (@${selected.cfHandle})` : ""}
          </span>
          <span className="shrink-0 font-mono text-[11px]">
            {[selected.group, selected.detail].filter(Boolean).join(" • ")}
          </span>
          <button
            type="button"
            onClick={() => onChange("")}
            disabled={disabled}
            aria-label={`Clear ${selected.name}`}
            className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {open && (
      <div
        role="listbox"
        aria-label="Trainees"
        // Keeps the search box focused, so pressing a name never closes the list under it.
        onMouseDown={(event) => event.preventDefault()}
        className="max-h-56 overflow-y-auto rounded-md border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      >
        {matches.length === 0 ? (
          <p className="px-2 py-2 text-xs text-gray-500 dark:text-zinc-400">
            No trainee matches
          </p>
        ) : (
          <>
            {shown.map((t, index) => (
              <button
                key={t.id}
                ref={index === marked ? markedRow : undefined}
                type="button"
                role="option"
                aria-selected={t.id === value}
                disabled={disabled}
                onClick={() => pick(t.id)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-xs hover:bg-gray-50 dark:hover:bg-zinc-800",
                  t.id === value
                    ? "bg-sky-50 font-bold text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
                    : "text-gray-700 dark:text-zinc-300",
                  index === marked && "bg-gray-100 dark:bg-zinc-800"
                )}
              >
                <span className="truncate">
                  {t.name}
                  {t.cfHandle ? ` (@${t.cfHandle})` : ""}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                  {[t.group, t.detail].filter(Boolean).join(" • ")}
                </span>
              </button>
            ))}
            {matches.length > shown.length && (
              <p className="px-2 py-1.5 text-[11px] text-gray-500 dark:text-zinc-400">
                {matches.length - shown.length} more — keep typing to narrow the list
              </p>
            )}
          </>
        )}
      </div>
      )}
    </div>
  );
}
