// src/components/forms/search-input.tsx
"use client";

import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Hide the clear-X affordance, e.g. compact header search boxes. Defaults to true. */
  clearable?: boolean;
  /** Reposition or recolour the leading icon (e.g. a clone header that pins it higher). */
  iconClassName?: string;
  className?: string;
  inputClassName?: string;
  onFocus?: () => void;
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  clearable = true,
  onFocus,
  iconClassName,
  className,
  inputClassName,
}: SearchInputProps) {
  return (
    <div className={cn("relative", className)}>
      <Search
        className={cn(
          "pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground",
          iconClassName
        )}
      />
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(
          "h-auto py-1.5 pl-9 pr-7 text-xs [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none",
          !clearable && "pr-2",
          inputClassName
        )}
      />
      {clearable && value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
