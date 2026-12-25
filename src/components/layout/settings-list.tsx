// src/components/layout/settings-list.tsx
// What every community-settings section is made of: one panel, rows divided by a hairline
// instead of a card inside a card, and quiet icon buttons at the end of a row.
import { type ReactNode } from "react";
import { Loader2, type LucideIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SettingsPanel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        "space-y-5 rounded-2xl border border-gray-200 bg-white p-4 font-sans shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6",
        className
      )}
    >
      {children}
    </section>
  );
}

export function SettingsList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ul className={cn("divide-y divide-gray-200 dark:divide-zinc-800", className)}>{children}</ul>
  );
}

export interface SettingsRowProps {
  title: ReactNode;
  /** Pills after the title. */
  badges?: ReactNode;
  /** The quiet line under the title. */
  meta?: ReactNode;
  actions?: ReactNode;
  /** Anything that belongs to the row and needs its full width. */
  children?: ReactNode;
}

export function SettingsRow({ title, badges, meta, actions, children }: SettingsRowProps) {
  return (
    <li className="py-3.5 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 dir="auto" className="min-w-0 break-words text-sm font-bold text-gray-900 dark:text-gray-100">
              {title}
            </h3>
            {badges}
          </div>
          {meta && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
              {meta}
            </div>
          )}
        </div>
        {actions && <div className="-mt-1.5 flex shrink-0 items-center gap-0.5">{actions}</div>}
      </div>
      {children}
    </li>
  );
}

export interface RowActionProps {
  icon: LucideIcon;
  /** Read out and shown on hover; the button itself carries no text. */
  label: string;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  /** `on` for a switched-on toggle, `danger` for something that deletes. */
  tone?: "default" | "on" | "danger";
  expanded?: boolean;
  className?: string;
}

const actionTone = {
  default: "text-gray-500 hover:text-sky-700 dark:text-gray-400 dark:hover:text-sky-300",
  on: "text-amber-600 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300",
  danger:
    "text-gray-500 hover:bg-red-50 hover:text-red-600 dark:text-gray-400 dark:hover:bg-red-950/40 dark:hover:text-red-400",
};

export function RowAction({
  icon: Icon,
  label,
  onClick,
  disabled,
  busy,
  tone = "default",
  expanded,
  className,
}: RowActionProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onClick}
      disabled={disabled || busy}
      title={label}
      aria-label={label}
      aria-expanded={expanded}
      className={cn("h-8 w-8 hover:bg-gray-100 dark:hover:bg-zinc-800", actionTone[tone], className)}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
    </Button>
  );
}

/** The same quiet icon for a row action that opens another site. */
export function RowLink({ icon: Icon, label, href }: { icon: LucideIcon; label: string; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      title={label}
      aria-label={label}
      className={cn(
        buttonVariants({ variant: "ghost", size: "icon" }),
        "cf-nav-tab h-8 w-8 hover:bg-gray-100 dark:hover:bg-zinc-800",
        actionTone.default
      )}
    >
      <Icon className="h-4 w-4" />
    </a>
  );
}
