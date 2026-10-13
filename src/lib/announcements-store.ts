"use client";

import { useEffect, useState } from "react";

export interface CommunityAnnouncement {
  id: string;
  title: string;
  category: "ANNOUNCEMENT" | "XP LEADERBOARD" | "CONTEST" | "LAB SCHEDULE" | "WORKSHOP";
  author: string;
  date: string;
  location?: string;
  content: string;
  isPinned?: boolean;
  actionLabel?: string;
  actionTab?: string;
}

export function useRealtimeAnnouncements() {
  const [announcements, setAnnouncements] = useState<CommunityAnnouncement[]>([]);
  const [isSyncing, setIsSyncing] = useState(true);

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
                month: "short",
                day: "numeric",
                year: "numeric",
              }),
            }))
          );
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
  }, []);

  return { announcements, isSyncing };
}
