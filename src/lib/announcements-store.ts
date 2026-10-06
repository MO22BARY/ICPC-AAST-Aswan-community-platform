// src/lib/announcements-store.ts
"use client";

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

export const DEFAULT_ANNOUNCEMENTS: CommunityAnnouncement[] = [
  {
    id: "ann_1",
    title: "ECPC 2026 Master Plan — Lab Schedule & Attendance",
    category: "LAB SCHEDULE",
    author: "Eng. Ziad El-Sayed",
    date: "October 2026",
    location: "AASTMT Aswan Campus",
    content:
      "Welcome all trainees to the ICPC AAST Aswan competitive programming season! In-person training labs are active across our three designated rooms (Room 101, 102, and 201). Weekly attendance contributes directly to your community XP and team selection eligibility for ECPC.\n\nMake sure to bring your laptop and have your Codeforces handle linked to track all accepted problem solves.",
    isPinned: true,
  },
  {
    id: "ann_2",
    title: "Official Community Scoreboard: Ranked Purely by XP",
    category: "XP LEADERBOARD",
    author: "ICPC AAST Training Committee",
    date: "October 2026",
    location: "Live Standings",
    content:
      "The community scoreboard now ranks all trainees strictly by earned XP across problem sheets, lab attendance sessions, and contests. Check your current ranking and squad standings anytime via the Scoreboard tab.",
    isPinned: true,
    actionLabel: "View Community Scoreboard »",
    actionTab: "SCOREBOARD",
  },
  {
    id: "ann_3",
    title: "Codeforces Handle Verification & Anti-Impersonation System",
    category: "ANNOUNCEMENT",
    author: "Admin Control Center",
    date: "October 2026",
    location: "Profile Settings",
    content:
      "To ensure fair XP tracking and prevent handle spoofing, all trainees must verify their Codeforces handles via the one-time code verification wizard. Verified handles receive an immediate +20 XP bonus and live AC problem synchronization.",
    isPinned: false,
  },
];

const STORAGE_KEY = "icpc_aswan_community_announcements";

export function getStoredAnnouncements(): CommunityAnnouncement[] {
  if (typeof window === "undefined") return DEFAULT_ANNOUNCEMENTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_ANNOUNCEMENTS));
      return DEFAULT_ANNOUNCEMENTS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_ANNOUNCEMENTS;
  } catch {
    return DEFAULT_ANNOUNCEMENTS;
  }
}

export function saveStoredAnnouncements(announcements: CommunityAnnouncement[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(announcements));
    window.dispatchEvent(new Event("aswan_announcements_changed"));
  } catch (err) {
    console.error("Failed to save announcements:", err);
  }
}

export function addStoredAnnouncement(
  data: Omit<CommunityAnnouncement, "id" | "date">
): CommunityAnnouncement {
  const current = getStoredAnnouncements();
  const newAnn: CommunityAnnouncement = {
    ...data,
    id: `ann_${Date.now()}`,
    date: new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" }),
  };
  const updated = [newAnn, ...current];
  saveStoredAnnouncements(updated);
  return newAnn;
}

export function updateStoredAnnouncement(
  id: string,
  updates: Partial<CommunityAnnouncement>
): void {
  const current = getStoredAnnouncements();
  const updated = current.map((a) => (a.id === id ? { ...a, ...updates } : a));
  saveStoredAnnouncements(updated);
}

export function deleteStoredAnnouncement(id: string): void {
  const current = getStoredAnnouncements();
  const updated = current.filter((a) => a.id !== id);
  saveStoredAnnouncements(updated);
}
