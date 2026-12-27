"use client";

import { useMemo } from "react";
import { useApi } from "@/hooks/use-api";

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

const NOBODY: AnnouncementPeople = {};

/** `announcements` is null until the feed has arrived. */
export function useAnnouncements() {
  const { data, failed, refetch } = useApi<{
    announcements: (CommunityAnnouncement & { createdAt: string })[];
    people?: AnnouncementPeople;
  }>("/api/announcements");

  const announcements = useMemo<CommunityAnnouncement[] | null>(
    () =>
      data?.announcements.map((announcement) => ({
        ...announcement,
        date: new Date(announcement.createdAt).toLocaleDateString("en-US", {
          timeZone: "Africa/Cairo",
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
      })) ?? null,
    [data]
  );

  return { announcements, people: data?.people ?? NOBODY, failed, refetch };
}
