// src/components/data-display/cf-handle-link.tsx
import { ExternalLink } from "lucide-react";
import { cfProfileUrl } from "@/lib/codeforces-data";
import { cn } from "@/lib/utils";

/** The trainee's Codeforces handle, as the link itself, plus the arrow that hints
 *  it leaves the platform. The whole text is the target — a 12px icon alone is a
 *  miss on touch. */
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
    // `cf-nav-tab` keeps the classic theme's global link blue off this control.
    <a
      href={cfProfileUrl(handle)}
      target="_blank"
      rel="noreferrer"
      title={`Open ${handle} on Codeforces`}
      className={cn(
        "cf-nav-tab inline-flex max-w-full items-center gap-1 truncate font-mono hover:underline",
        className
      )}
    >
      <span className="min-w-0 truncate">@{handle}</span>
      <ExternalLink aria-hidden className={cn("h-3 w-3 shrink-0 opacity-60", iconClassName)} />
    </a>
  );
}
