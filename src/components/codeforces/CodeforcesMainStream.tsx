// src/components/codeforces/CodeforcesMainStream.tsx
"use client";

import React, { Fragment, useState, useEffect } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import { type AnnouncementAuthor, useRealtimeAnnouncements } from "@/lib/announcements-store";
import { type NavTab } from "@/types";
import { canTakeAttendance } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { communityTitleFor, displayNameClass } from "@/lib/community-title";
import { MENTION_SPLIT } from "@/lib/mentions";
import { MasterScoreboard, type StandingsPeriod } from "@/components/master-plan/MasterScoreboard";
import { DailyPuzzleCard } from "@/components/master-plan/DailyPuzzleCard";
import { Trophy, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/data-display/status-pill";
import { COMMUNITY } from "@/config/community";

interface CodeforcesMainStreamProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

/** Addresses typed into a message open; everything around them stays as written. */
function LinkedText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s<>"]+)/g).map((part, i) => {
        if (i % 2 === 0) return part;
        // A full stop or a closing bracket after the address ends the sentence, not the link.
        const url = part.replace(/[.,;:!?)\]،؛؟]+$/, "");
        return (
          <Fragment key={i}>
            <a dir="ltr" href={url} target="_blank" rel="noreferrer noopener" className="break-all hover:underline">
              {url}
            </a>
            {part.slice(url.length)}
          </Fragment>
        );
      })}
    </>
  );
}

/**
 * The message is plain text with @username tokens typed into it. Only a token that
 * names a live account turns into a name, and it reads like the profile line:
 * "@username · community title" in his colour. Anything else — a handle that was
 * deleted, an email address, a stray @ — stays the text it was written as.
 */
function AnnouncementMessage({
  text,
  people,
}: {
  text: string;
  people: Record<string, AnnouncementAuthor>;
}) {
  return (
    <>
      {text.split(MENTION_SPLIT).map((part, i) => {
        const account = part.startsWith("@")
          ? people[part.slice(1).toLowerCase()]
          : undefined;
        if (!account) return <LinkedText key={i} text={part} />;
        const title = communityTitleFor(account.username, account.communityTitle);
        return (
          <Link
            key={i}
            href={`/profile/${encodeURIComponent(account.username)}`}
            title={`${account.username}'s profile`}
            dir="ltr"
            className={cn(
              "cf-nav-tab font-mono font-bold hover:underline",
              displayNameClass(account.username, account.cfRating, account.titleColor)
            )}
          >
            @{account.username}
            {title ? <span className="whitespace-nowrap"> · {title}</span> : null}
          </Link>
        );
      })}
    </>
  );
}

export function CodeforcesMainStream({
  activeTab,
  onTabChange,
}: CodeforcesMainStreamProps) {
  const { data: session } = useSession();
  // Master Plan State
  const [trainees, setTrainees] = useState<TraineeMasterRecord[]>([]);
  // The period somebody pressed; until then the server answers with the season being played.
  const [askedSeason, setAskedSeason] = useState<StandingsPeriod | null>(null);
  const [currentSeason, setCurrentSeason] = useState<StandingsPeriod>("winter");
  const season = askedSeason ?? currentSeason;
  const [winterCampStartDate, setWinterCampStartDate] = useState<string | null>(null);
  const [isLoadingSeason, setIsLoadingSeason] = useState(true);
  const [standingsFailed, setStandingsFailed] = useState(false);
  const [solvedPuzzleIds, setSolvedPuzzleIds] = useState<string[]>([]);
  // `people` is every account the feed may turn into a name: an author or an @mention.
  const { announcements, people } = useRealtimeAnnouncements();

  // Synchronize real trainees from database for the selected scoreboard season
  useEffect(() => {
    let cancelled = false;
    async function loadRealData() {
      setIsLoadingSeason(true);
      try {
        const usersRes = await fetch(askedSeason ? `/api/scoreboard?season=${askedSeason}` : "/api/scoreboard")
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        if (cancelled) return;
        // The names of another period must not stay under this one's title.
        setStandingsFailed(!usersRes);
        if (!usersRes) {
          setTrainees([]);
          return;
        }
        setWinterCampStartDate(usersRes.winterCampStartDate ?? null);
        if (!askedSeason) setCurrentSeason(usersRes.season ?? "winter");
        if (Array.isArray(usersRes.trainees)) {
          const mapped: TraineeMasterRecord[] = usersRes.trainees.map((u: any) => {
            // /api/scoreboard already flattens the squad to its name in `group`.
            const squadName = u.group || u.squad?.name || "Unassigned";
            return {
              id: u.id,
              username: u.username,
              name: u.name || "Trainee",
              email: u.email,
              image: u.image ?? null,
              // Staff put in a training group is in the standings too; keep his
              // real role so the tools that filter by it stay honest.
              role: u.role || "TRAINEE",
              squad: squadName,
              group: squadName,
              room: u.room || "Unassigned",
              level: u.level ?? null,
              cfHandle: u.cfHandle || "",
              cfAvatar: u.cfAvatar || "",
              cfRating: u.cfRating ?? null,
              cfRank: u.cfRank || "Unrated",
              titleColor: u.titleColor ?? null,
              isVerified: Boolean(u.isVerified),
              attendanceXp: u.attendanceXp || 0,
              sheetsXp: u.sheetsXp || 0,
              contestsXp: u.contestsXp || 0,
              dailyPuzzleXp: u.dailyPuzzleXp || 0,
              learningHubXp: u.learningHubXp || 0,
              totalXp: u.totalXp || 0,
              sessionsAttended: u.sessionsAttended || 0,
              sheetsCompleted: u.sheetsCompleted || 0,
              contestsJoined: u.contestsJoined || 0,
              puzzlesSolved: u.puzzlesSolved || 0,
              materialsChecked: u.materialsChecked || 0,
            };
          });
          setTrainees(mapped);
        }
      } catch (e) {
        console.error("Failed to load real trainees in MainStream", e);
      } finally {
        if (!cancelled) setIsLoadingSeason(false);
      }
    }
    loadRealData();
    return () => {
      cancelled = true;
    };
  }, [askedSeason]);

  // Marks today's puzzle answered in this browser session. The server grades
  // the answer and owns XP idempotency; this only drives the local UI state.
  const handleSolvePuzzle = (puzzleId: string) => {
    if (solvedPuzzleIds.includes(puzzleId)) return;
    setSolvedPuzzleIds((prev) => [...prev, puzzleId]);
  };

  return (
    <div className="w-full space-y-5 font-sans">
      {/* ========================================================
       * 1. TAB: HOME (OVERVIEW & QUICK COMMUNITY CARDS)
       * ======================================================== */}
      {activeTab === "HOME" && (
        <div className="space-y-5">
          {/* Community Announcements & Updates */}
          <div className="space-y-3">
            <div className="scenery-heading flex items-center justify-between gap-2 border-b border-gray-200 dark:border-zinc-800 pb-2">
              <h3 className="rounded px-1.5 py-0.5 text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                Announcements &amp; Training Updates
              </h3>
              <span className="shrink-0 whitespace-nowrap text-[11px] font-mono text-gray-500 dark:text-zinc-400">
                {COMMUNITY.name}
              </span>
            </div>

            {announcements.map((ann) => {
              const tag = ann.authorProfile;
              const tagTitle = tag ? communityTitleFor(tag.username, tag.communityTitle) : "";
              return (
              <article
                key={ann.id}
                className={`rounded border bg-white dark:bg-zinc-900 overflow-hidden ${
                  ann.isPinned
                    ? "border-amber-300 dark:border-amber-800/80"
                    : "border-gray-300 dark:border-zinc-700"
                }`}
              >
                <div className="bg-gray-100 dark:bg-zinc-800 px-4 py-2.5 border-b border-gray-300 dark:border-zinc-700 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {ann.isPinned && (
                      <StatusPill color="amber" className="shrink-0 whitespace-nowrap">PINNED</StatusPill>
                    )}
                    <h2 dir="auto" className="min-w-0 break-words text-sm font-bold text-gray-900 dark:text-gray-100">
                      {ann.title}
                    </h2>
                  </div>
                  <StatusPill color="sky" className="shrink-0 whitespace-nowrap">
                    {ann.category}
                  </StatusPill>
                </div>

                <div className="px-4 py-2 text-[11px] text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-zinc-800/60 flex items-center justify-between">
                  <div>
                    <span>By</span>{" "}
                    {/* The tag IS the account, so the line reads like the profile h1:
                     *  "username · community title" in his own colour, opening his
                     *  profile. An author matching no account stays plain text — a
                     *  typed team name, or a deleted one, gets no dead profile link. */}
                    {tag ? (
                      <Link
                        href={`/profile/${encodeURIComponent(tag.username)}`}
                        title={`${tag.username}'s profile`}
                        className={cn(
                          "cf-nav-tab font-mono font-bold hover:underline",
                          displayNameClass(tag.username, tag.cfRating, tag.titleColor)
                        )}
                      >
                        {tag.username}
                        {tagTitle ? (
                          <span className="whitespace-nowrap"> · {tagTitle}</span>
                        ) : null}
                      </Link>
                    ) : (
                      <span className="font-bold text-sky-600 dark:text-sky-400 font-mono">
                        {ann.author}
                      </span>
                    )}{" "}
                    <span>· {ann.date} {ann.location ? `· ${ann.location}` : ""}</span>
                  </div>
                </div>

                <div className="p-4 text-xs text-gray-700 dark:text-gray-300 leading-relaxed space-y-2 whitespace-pre-line">
                  <p dir="auto" className="break-words">
                    <AnnouncementMessage text={ann.content} people={people} />
                  </p>

                  {ann.actionLabel && (
                    <div className="pt-2">
                      <Button
                        variant={
                          ann.actionTab === "DAILY_PUZZLE"
                            ? "default"
                            : ann.actionTab === "SCOREBOARD"
                              ? "default"
                              : "outline"
                        }
                        onClick={() => {
                          if (ann.actionTab) {
                            onTabChange(ann.actionTab as NavTab);
                          }
                        }}
                        className={cn(
                          "h-auto gap-1.5 px-3.5 py-1.5 text-xs font-bold",
                          ann.actionTab === "DAILY_PUZZLE" &&
                            "bg-sky-600 text-white hover:bg-sky-700",
                          ann.actionTab === "SCOREBOARD" &&
                            "bg-amber-500 text-zinc-950 hover:bg-amber-600"
                        )}
                      >
                        <Trophy
                          className={cn(
                            "w-3.5 h-3.5",
                            ann.actionTab === "DAILY_PUZZLE"
                              ? "text-current"
                              : ann.actionTab === "SCOREBOARD"
                                ? "text-current"
                                : "text-amber-600 dark:text-amber-400"
                          )}
                        />
                        <span>{ann.actionLabel}</span>
                      </Button>
                    </div>
                  )}
                </div>
              </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================
       * 2. TAB: ATTENDANCE (ADMIN ONLY)
       * Attendance is recorded on /admin/attendance, the DB-backed screen that
       * loads real sessions and writes through /api/attendance. This tab links
       * to it rather than hosting a second copy with no session data.
       * ======================================================== */}
      {activeTab === "ATTENDANCE" && canTakeAttendance(session?.user?.role) && (
        <div className="rounded-lg border border-gray-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-3 font-sans">
          <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
            Attendance is taken in the admin dashboard
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Mark presence, activity and bootcamp tiers against the saved training sessions — XP is written to the ledger from there.
          </p>
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/attendance" className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>Open attendance</span>
            </Link>
          </Button>
        </div>
      )}

      {/* ========================================================
       * 3. TAB: SCOREBOARD (COMMUNITY LEADERBOARD)
       * ======================================================== */}
      {activeTab === "SCOREBOARD" && (
        <MasterScoreboard
          trainees={trainees}
          season={season}
          onSeasonChange={setAskedSeason}
          winterCampStartDate={winterCampStartDate}
          viewerId={session?.user?.id ?? null}
          loadFailed={standingsFailed}
          isLoadingSeason={isLoadingSeason}
        />
      )}

      {/* ========================================================
       * 4. TAB: DAILY PUZZLE (لغز اليوم - Trainee Only)
       * ======================================================== */}
      {activeTab === "DAILY_PUZZLE" && (
        canTakeAttendance(session?.user?.role) ? (
          <div className="rounded-xl border border-gray-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-3 font-sans">
            <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
              Daily Puzzle is for Trainees Only
            </h3>
            <p className="text-xs text-gray-500 dark:text-zinc-400 max-w-md mx-auto">
              The daily puzzle is for trainees. Publish it from Community settings &rarr; Daily puzzle.
            </p>
            <div className="pt-1">
              <Button asChild variant="primaryBlue" size="sm" className="text-xs font-bold">
                <Link href="/admin?tab=puzzle" className="cf-nav-tab">
                  Manage Daily Puzzles
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <DailyPuzzleCard
            onSolvePuzzle={handleSolvePuzzle}
            solvedPuzzleIds={solvedPuzzleIds}
          />
        )
      )}
    </div>
  );
}
