// src/components/data-display/cf-handle-link.tsx
import { ExternalLink } from "lucide-react";
import { cfProfileUrl } from "@/lib/codeforces-data";
import { cn } from "@/lib/utils";

/** The trainee's Codeforces handle plus the button that opens it on Codeforces. */
export function CfHandleLink({
  handle,
  className,
  iconClassName,
}: {
  handle: string;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1", className)}>
      <span className="truncate font-mono">@{handle}</span>
      {/* `cf-nav-tab` keeps the classic theme's global link blue off this control. */}
      <a
        href={cfProfileUrl(handle)}
        target="_blank"
        rel="noreferrer"
        title="Open on Codeforces"
        aria-label={`Open ${handle} on Codeforces`}
        className={cn(
          "cf-nav-tab shrink-0 rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-sky-600 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-sky-400",
          iconClassName
        )}
      >
        <ExternalLink className="h-3 w-3" />
      </a>
    </span>
  );
}
