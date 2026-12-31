// src/components/codeforces/NotificationsBell.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Bell, BookOpen, Check, FileSpreadsheet, Megaphone, Puzzle, Snowflake, Swords, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDismiss } from "@/hooks/use-dismiss";
import { cn } from "@/lib/utils";
import {
  hideRead,
  notificationAge,
  notificationKey,
  type NotificationItem,
  type NotificationKind,
  withReadKey,
} from "@/lib/notifications";

/** A trainee leaves the feed open; a sheet published behind him should still
 *  reach the bell without him reloading the page. */
const REFRESH_MS = 5 * 60_000;
const DEDUP_MS = 5_000;
const READ_PREFIX = "notifications:read:";
const READ_SYNC_EVENT = "icpc:notifications-read";

interface NotificationsPayload {
  items: NotificationItem[];
  readKeys: string[];
}

// CodeforcesNavbar mounts both `strip` (mobile) and `bar` (desktop) bells.
// Sharing the in-flight/recent fetch keeps a single page load from hitting
// /api/notifications twice while keeping both instances in sync across resizes.
let sharedFetch: { at: number; promise: Promise<NotificationsPayload> } | null = null;

function fetchNotificationsShared(): Promise<NotificationsPayload> {
  const now = Date.now();
  if (sharedFetch && now - sharedFetch.at < DEDUP_MS) {
    return sharedFetch.promise;
  }
  const promise = fetch("/api/notifications", { cache: "no-store" }).then(
    (response): Promise<NotificationsPayload> => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    }
  );
  sharedFetch = { at: now, promise };
  // A failure is not worth sharing: the next bell to ask tries again.
  promise.catch(() => {
    if (sharedFetch?.promise === promise) sharedFetch = null;
  });
  return promise;
}

function persistReadKeysToServer(keys: string[]) {
  if (keys.length === 0) return;
  fetch("/api/notifications/read", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keys }),
    keepalive: true,
  }).catch(() => {});
}

const GLYPHS: Record<NotificationKind, typeof Bell> = {
  announcement: Megaphone,
  sheet: FileSpreadsheet,
  material: BookOpen,
  puzzle: Puzzle,
  duel: Swords,
  match: Trophy,
  camp: Snowflake,
};

/** The rows this account dismissed in this browser. Malformed or blocked storage means none. */
function readKeys(userId: string): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(`${READ_PREFIX}${userId}`) ?? "[]");
    return Array.isArray(stored) ? stored.filter((key) => typeof key === "string") : [];
  } catch {
    return [];
  }
}

function writeReadKeys(userId: string, keys: string[]) {
  try {
    localStorage.setItem(`${READ_PREFIX}${userId}`, JSON.stringify(keys));
  } catch {
    // The account keeps its own copy; this browser only forgets.
  }
}

interface NotificationsBellProps {
  /** `strip` sits in the phone's top bar next to ☰, `bar` in the desktop utility bar. */
  tone: "strip" | "bar";
}

export function NotificationsBell({ tone }: NotificationsBellProps) {
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [read, setRead] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const area = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    const localKeys = readKeys(userId);
    setRead(localKeys);
    try {
      const payload = await fetchNotificationsShared();
      setFailed(false);
      setItems(payload.items);
      // Merge server-persisted read keys with any local keys so read state survives
      // across logins, devices, and browsers.
      let merged = localKeys;
      for (const key of payload.readKeys) {
        merged = withReadKey(merged, key);
      }
      if (merged.length !== localKeys.length) {
        writeReadKeys(userId, merged);
      }
      setRead(merged);
    } catch (error) {
      // What the bell already shows stays: an empty panel would say there is no news.
      console.error("Failed to load notifications:", error);
      setFailed(true);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    load();
    const timer = setInterval(load, REFRESH_MS);
    const onSync = () => setRead(readKeys(userId));
    // Coming back to the tab reads the feed at once, so news is not up to five minutes late.
    const onReturn = () => {
      if (document.visibilityState === "visible") load();
    };
    window.addEventListener(READ_SYNC_EVENT, onSync);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener(READ_SYNC_EVENT, onSync);
    };
  }, [userId, load]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);
  useDismiss(area, open, () => setOpen(false));

  if (!userId) return null;

  // Opening the bell reads nothing. A row clears only when he marks it or follows
  // it, so the number on the bell and the rows in the panel are always the same set.
  const visible = hideRead(items, read);
  const unread = visible.length;

  /** Row gone from the panel and from the badge, here and on his other devices.
   *  Merging off the stored list, not off this render's copy, so two marks clicked
   *  one after another cannot overwrite each other. */
  const markRead = (item: NotificationItem) => {
    const key = notificationKey(item);
    const next = withReadKey(readKeys(userId), key);
    writeReadKeys(userId, next);
    setRead(next);
    sharedFetch = null;
    window.dispatchEvent(new CustomEvent(READ_SYNC_EVENT));
    persistReadKeysToServer([key]);
  };

  const markAllRead = () => {
    if (visible.length === 0) return;
    const keysToMark = visible.map((item) => notificationKey(item));
    let next = readKeys(userId);
    for (const key of keysToMark) {
      next = withReadKey(next, key);
    }
    writeReadKeys(userId, next);
    setRead(next);
    sharedFetch = null;
    window.dispatchEvent(new CustomEvent(READ_SYNC_EVENT));
    persistReadKeysToServer(keysToMark);
  };

  // Two shapes, one behaviour — the same split the theme toggle uses: a bare
  // handle on the phone strip, a boxed control in the desktop utility bar. The
  // strip version is the last handle in the bar, so falling to the left of its
  // own right edge always fits inside the screen; one rem of slack keeps the
  // panel off the corners.
  const stripButton =
    "h-auto w-auto cursor-pointer rounded p-2 text-gray-700 hover:bg-gray-200/70 dark:text-gray-200 dark:hover:bg-zinc-700/60";
  const boxedButton =
    "winter-pill h-auto w-auto cursor-pointer rounded-full border border-gray-300 bg-white p-1.5 text-gray-700 hover:border-sky-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-200";

  return (
    <div ref={area} className={cn("relative", tone === "strip" ? "lg:hidden" : "hidden lg:block")}>
      <Button
        onClick={() => setOpen(!open)}
        variant="ghost"
        size="icon"
        aria-label={unread > 0 ? `Notifications, ${unread} new` : "Notifications"}
        aria-expanded={open}
        aria-controls={`cf-notifications-panel-${tone}`}
        title="What is new for you"
        className={tone === "strip" ? stripButton : boxedButton}
      >
        <Bell
          className={cn(
            tone === "strip" ? "h-5 w-5" : "h-3.5 w-3.5",
            "text-sky-600 dark:text-sky-400"
          )}
        />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold leading-none text-amber-950"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Button>

      {open && (
        <div
          id={`cf-notifications-panel-${tone}`}
          role="region"
          aria-label="What is new for you"
          className="winter-popover absolute right-0 top-full z-[100] mt-1.5 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-gray-300 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
        >
          {visible.length === 0 ? (
            <p className="px-3 py-3 text-xs text-gray-500 dark:text-gray-400">
              {failed
                ? "The news could not be loaded. Close this and open it again to retry."
                : "Nothing new."}
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2 dark:border-zinc-800">
                <span className="text-[11px] font-bold text-gray-700 dark:text-zinc-200">
                  Notifications ({unread})
                </span>
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-[11px] font-semibold text-sky-600 hover:underline dark:text-cyan-300 cursor-pointer"
                >
                  Mark all read
                </button>
              </div>
              <ul className="max-h-80 overflow-y-auto py-1">
              {visible.map((item) => {
                const Glyph = GLYPHS[item.kind];
                return (
                  // The row itself navigates, so the mark sits beside the link, not
                  // inside it — a button cannot live in an anchor. Stretching it to
                  // the full row height keeps a real touch target on a phone.
                  <li key={notificationKey(item)} className="flex">
                    <Link
                      href={item.href}
                      onClick={() => {
                        markRead(item);
                        setOpen(false);
                      }}
                      className="cf-nav-tab flex min-w-0 flex-1 items-start gap-2 px-3 py-2 hover:bg-gray-100 dark:hover:bg-zinc-800"
                    >
                      <Glyph className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                      <span className="min-w-0">
                        <span className="block break-words text-xs font-bold text-gray-800 dark:text-gray-100">
                          {item.title}
                        </span>
                        <span className="block text-[11px] text-gray-500 dark:text-gray-400">
                          {item.detail} · {notificationAge(item.createdAt)}
                        </span>
                      </span>
                    </Link>
                    <Button
                      onClick={() => markRead(item)}
                      variant="ghost"
                      size="icon"
                      aria-label={`Mark as read: ${item.title}`}
                      title="Mark as read"
                      className="h-auto w-9 shrink-0 self-stretch rounded-none text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-500 dark:hover:bg-zinc-800 dark:hover:text-gray-200"
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                  </li>
                );
              })}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
