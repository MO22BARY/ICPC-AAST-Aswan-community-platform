"use client";

import { useCallback, useEffect, useState } from "react";

/** The account behind an announcement's author text, when one matches. */
export interface AnnouncementAuthor {
  username: string;
  communityTitle: string | null;
  titleColor: string | null;
  cfRating: number | null;
}

/** Every account an announcement can point at, keyed by its lower-case username. */
export type AnnouncementPeople = Record<string, AnnouncementAuthor>;

export interface CommunityAnnouncement {
  id: string;
  title: string;
  category: "ANNOUNCEMENT" | "XP LEADERBOARD" | "CONTEST" | "LAB SCHEDULE" | "WORKSHOP";
  author: string;
  authorProfile?: AnnouncementAuthor | null;
  date: string;
  location?: string;
  content: string;
  isPinned?: boolean;
  actionLabel?: string;
  actionTab?: string;
}

export function useRealtimeAnnouncements() {
  const [announcements, setAnnouncements] = useState<CommunityAnnouncement[]>([]);
  const [people, setPeople] = useState<AnnouncementPeople>({});
  const [isSyncing, setIsSyncing] = useState(true);
  // Admins edit announcements from the same screen, so the list needs a way to
  // re-read the database without a full page reload.
  const [reloadKey, setReloadKey] = useState(0);
  const refetch = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/announcements")
      .then(async (response) => {
        if (!response.ok) throw new Error("Failed to load announcements");
        const data = await response.json();
        if (!cancelled && Array.isArray(data.announcements)) {
          setAnnouncements(
            data.announcements.map((announcement: CommunityAnnouncement & { createdAt: string }) => ({
              ...announcement,
              date: new Date(announcement.createdAt).toLocaleDateString("en-US", {
                timeZone: "Africa/Cairo",
                month: "short",
                day: "numeric",
                year: "numeric",
              }),
            }))
          );
          setPeople((data.people ?? {}) as AnnouncementPeople);
        }
      })
      .catch((error) => {
        console.error("Failed to load announcements from the database:", error);
        if (!cancelled) setAnnouncements([]);
      })
      .finally(() => {
        if (!cancelled) setIsSyncing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  return { announcements, people, isSyncing, refetch };
}
