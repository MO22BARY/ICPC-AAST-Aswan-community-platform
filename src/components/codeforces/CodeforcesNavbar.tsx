// src/components/codeforces/CodeforcesNavbar.tsx
"use client";

import React from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { CodeforcesBarsLogo } from "./CodeforcesBarsLogo";
import { ThemeToggle } from "./ThemeToggle";
import { Menu, MoreVertical, Snowflake } from "lucide-react";
import { useServerClock } from "@/hooks/use-server-clock";
import { Button } from "@/components/ui/button";
import { canManage, isStaff, roleHome, settingsHome } from "@/lib/roles";
import { titleColorClass } from "@/lib/community-title";
import { cn } from "@/lib/utils";
import { requestIntro } from "@/lib/champions-intro";
import { useMobilePanels } from "@/components/layout/mobile-panels";
import { ChampionsTrophy } from "@/components/champions/ChampionsTrophy";
import { NotificationsBell } from "./NotificationsBell";
import { isWinterTheme, useCFTheme } from "@/context/CodeforcesThemeContext";
import { type NavTab } from "@/types";

interface CodeforcesNavbarProps {
  activeTab?: NavTab;
  onTabChange?: (tab: NavTab) => void;
}

export function CodeforcesNavbar({
  activeTab,
  onTabChange,
}: CodeforcesNavbarProps) {
  const { data: session, status } = useSession();
  const { theme } = useCFTheme();
  const serverTime = useServerClock();
  const { open: openPanel, hasSidebar, toggle: togglePanel, close: closePanels } = useMobilePanels();

  const getTabHref = (id: NavTab): string => {
    switch (id) {
      case "HOME":
        return "/";
      case "SCOREBOARD":
        return "/?tab=scoreboard";
      case "COMMUNITY_SETTINGS":
        return "/admin";
      case "MY_DASHBOARD":
        return "/trainee";
      case "ATTENDANCE":
        return "/admin/attendance";
      case "DAILY_PUZZLE":
        return "/?tab=daily_puzzle";
      case "DUELS":
        return "/duels";
      case "CHAMPIONS_LEAGUE":
        return "/root-cup";
      case "SETTINGS":
        return "/settings";
      default:
        return "/";
    }
  };

  // When not logged in, users can ONLY see HOME and SCOREBOARD
  const role = session?.user?.role;
  const staffAccount = isStaff(role);
  const navTabs: { id: NavTab; label: string; href?: string }[] = !session?.user
    ? [
        { id: "HOME", label: "HOME" },
        { id: "SCOREBOARD", label: "SCOREBOARD" },
      ]
    : staffAccount
      ? [
          { id: "HOME", label: "HOME" },
          { id: "SCOREBOARD", label: "SCOREBOARD" },
          // Staff has a dashboard too — it just shows his profile and his tools.
          { id: "MY_DASHBOARD", label: "MY DASHBOARD", href: "/trainee" },
          { id: "DUELS", label: "DUELS", href: "/duels" },
          { id: "CHAMPIONS_LEAGUE", label: "ROOT CUP", href: "/root-cup" },
          // Community settings opens on the viewer's own section: an Operation,
          // Training or Scientific account never sees a tab it cannot run.
          {
            id: "COMMUNITY_SETTINGS",
            label: "COMMUNITY SETTINGS",
            href: settingsHome(role),
          },
          ...(canManage(role, "attendance")
            ? [{ id: "ATTENDANCE" as NavTab, label: "ATTENDANCE", href: "/admin/attendance" }]
            : []),
          { id: "SETTINGS", label: "SETTINGS", href: "/settings" },
        ]
      : [
          { id: "HOME", label: "HOME" },
          { id: "SCOREBOARD", label: "SCOREBOARD" },
          { id: "MY_DASHBOARD", label: "MY DASHBOARD", href: "/trainee" },
          { id: "DUELS", label: "DUELS", href: "/duels" },
          { id: "CHAMPIONS_LEAGUE", label: "ROOT CUP", href: "/root-cup" },
          { id: "DAILY_PUZZLE", label: "DAILY PUZZLE" },
          { id: "SETTINGS", label: "SETTINGS", href: "/settings" },
        ];

  const handleInPage = (tabId: NavTab) => {
    onTabChange?.(tabId);
    closePanels();
  };

  // One tab, two shapes: the underline strip on a desktop row and a full-width
  // row inside the phone's three-dashes panel.
  const renderTab = (tab: { id: NavTab; label: string; href?: string }, stacked: boolean) => {
    const isActive = activeTab === tab.id;
    const canHandleInPage = Boolean(
      onTabChange &&
        (tab.id === "HOME" ||
          tab.id === "SCOREBOARD" ||
          tab.id === "ATTENDANCE" ||
          tab.id === "DAILY_PUZZLE")
    );
    const isArctic = theme === "arctic";
    const isWinter = isWinterTheme(theme);
    const activeClasses = stacked
      ? "border-sky-600 bg-white text-sky-700 dark:border-sky-400 dark:bg-zinc-900 dark:text-sky-400"
      : isArctic
        ? "border-cyan-400 bg-transparent text-cyan-300 shadow-[0_6px_14px_-6px_rgba(56,189,248,0.65)] hover:bg-transparent hover:text-cyan-200"
        : isWinter
          ? "border-[#4b8cb0] bg-transparent text-[#1f5575] hover:bg-transparent hover:text-[#17435e]"
          : "border-sky-600 bg-white text-sky-700 hover:bg-white hover:text-sky-700 dark:border-sky-400 dark:bg-zinc-900 dark:text-sky-400 dark:hover:bg-zinc-900 dark:hover:text-sky-400";
    const idleClasses = stacked
      ? "border-transparent text-gray-700 hover:bg-gray-200/60 hover:text-sky-600 dark:text-gray-300 dark:hover:bg-zinc-800/60 dark:hover:text-sky-300"
      : isArctic
        ? "border-transparent text-slate-300 hover:bg-cyan-400/10 hover:text-cyan-200"
        : isWinter
          ? "border-transparent text-[#3a5263] hover:bg-[#dcebf4]/50 hover:text-[#1f5575]"
          : "border-transparent text-gray-700 hover:bg-gray-200/60 hover:text-sky-600 dark:text-gray-300 dark:hover:bg-zinc-800/60 dark:hover:text-sky-300";

    const winterTabFrost =
      isWinterTheme(theme) && isActive && !stacked ? (
        <span
          aria-hidden="true"
          className={
            theme === "arctic"
              ? "pointer-events-none absolute -bottom-[7px] left-1/2 z-10 flex h-3.5 w-3.5 -translate-x-1/2 items-center justify-center rounded-full bg-[#0d2236] text-cyan-300 shadow-[0_0_10px_rgba(56,189,248,0.95)] ring-1 ring-cyan-300/70"
              : "pointer-events-none absolute -bottom-[7px] left-1/2 z-10 flex h-3.5 w-3.5 -translate-x-1/2 items-center justify-center rounded-full bg-[#eef7fb] text-[#3c789c] shadow-[0_0_8px_rgba(94,174,214,0.85)] ring-1 ring-[#9ecce2]"
          }
        >
          <Snowflake className="h-2.5 w-2.5" />
        </span>
      ) : null;

    if (canHandleInPage) {
      return (
        <Button
          key={tab.id}
          variant="ghost"
          onClick={() => handleInPage(tab.id)}
          className={`relative h-auto cursor-pointer whitespace-nowrap rounded-none px-3 py-2 text-xs font-bold tracking-tight text-gray-700 sm:px-4 sm:text-[13px] dark:text-gray-300 ${
            isActive ? activeClasses : idleClasses
          } ${stacked ? "w-full justify-start border-l-2 py-2.5" : "border-b-2"}`}
        >
          {tab.label}
          {winterTabFrost}
        </Button>
      );
    }

    // The Root Cup tab wears its own dark green in every theme.
    const isChampions = tab.id === "CHAMPIONS_LEAGUE";
    const championsClasses = cn(
      "group/cup overflow-hidden bg-[radial-gradient(circle_at_80%_-20%,#1d7a4a_0%,#0c3320_45%,#06120b_100%)] text-white hover:text-white",
      stacked ? "border-l-4" : "mx-1 rounded-md",
      isActive ? "border-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.6)]" : "border-transparent"
    );

    return (
      <Link
        key={tab.id}
        href={tab.href || getTabHref(tab.id)}
        onClick={(e) => {
          closePanels();
          // The opening belongs to this window; a new-tab click must not start it here.
          const newTab = e.metaKey || e.ctrlKey || e.shiftKey;
          if (tab.id === "CHAMPIONS_LEAGUE" && !newTab) requestIntro();
        }}
        className={`cf-nav-tab relative whitespace-nowrap px-3 py-2 text-xs font-bold tracking-tight cursor-pointer sm:px-4 sm:text-[13px] ${
          stacked ? "block border-l-2 py-2.5" : "border-b-2"
        } ${isChampions ? championsClasses : isActive ? activeClasses : idleClasses}`}
      >
        {isChampions ? (
          <>
            {/* A light crosses the tab under the pointer. */}
            <span
              aria-hidden="true"
              className="absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-white/30 blur-sm transition-transform duration-700 motion-safe:group-hover/cup:translate-x-[420%]"
            />
            <span className="relative inline-flex items-center gap-1.5 align-top">
              <ChampionsTrophy className="-my-1 h-5 w-auto shrink-0" />
              {tab.label}
            </span>
          </>
        ) : (
          tab.label
        )}
        {!isChampions && winterTabFrost}
      </Link>
    );
  };

  const themeToggle = (boxClass: string) => (
    <ThemeToggle variant="ghost" size="icon" className={boxClass} />
  );

  const handleClass =
    "h-auto w-auto cursor-pointer rounded p-2 text-gray-700 hover:bg-gray-200/70 dark:text-gray-200 dark:hover:bg-zinc-700/60";

  const boxedThemeToggle = isWinterTheme(theme)
    ? "winter-pill rounded-full border border-gray-300 bg-white px-2.5 hover:border-sky-500 dark:border-zinc-700 dark:bg-zinc-800"
    : "rounded-full border border-gray-300 bg-white px-2.5 hover:border-sky-500 dark:border-zinc-700 dark:bg-zinc-800";

  return (
    <header className="relative z-40 w-full bg-gray-50 dark:bg-zinc-900 border-b border-gray-300 dark:border-zinc-800 transition-colors duration-300 ease-in-out">
      {/* Phone strip: the handles Codeforces parks at the very top of the
       *  page — the dashes open the tabs, the bell reports new content, and the
       *  dots open the feed's sidebar. */}
      <div className="relative z-30 mx-auto flex max-w-[1240px] items-center justify-between border-b border-gray-300 bg-gray-100 px-1.5 py-1 transition-colors duration-300 ease-in-out dark:border-zinc-800 dark:bg-zinc-800 lg:hidden">
        <Button
          onClick={() => togglePanel("tabs")}
          variant="ghost"
          size="icon"
          aria-label="Open navigation"
          aria-expanded={openPanel === "tabs"}
          className={handleClass}
        >
          <Menu className="h-5 w-5 text-sky-600 dark:text-sky-400" />
        </Button>

        <div className="flex items-center gap-1">
          {themeToggle(boxedThemeToggle)}
          {hasSidebar && (
            <Button
              onClick={() => togglePanel("sidebar")}
              variant="ghost"
              size="icon"
              aria-label="Open community sidebar"
              aria-expanded={openPanel === "sidebar"}
              className={handleClass}
            >
              <MoreVertical className="h-5 w-5 text-sky-600 dark:text-sky-400" />
            </Button>
          )}
          {/* Last so the panel it drops has the whole width of the screen to fall
           *  into; parked beside ☰ it would hang off the left edge of a phone. */}
          <NotificationsBell tone="strip" />
        </div>
      </div>

      {openPanel === "tabs" && (
        <nav
          aria-label="Site navigation"
          className="space-y-0.5 border-b border-gray-300 bg-gray-100 px-2 py-1.5 dark:border-zinc-800 dark:bg-zinc-800 lg:hidden"
        >
          {navTabs.map((tab) => renderTab(tab, true))}
        </nav>
      )}

      {/* Upper Utility Bar */}
      <div className="relative z-20 max-w-[1240px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {isWinterTheme(theme) && (
          <svg
            aria-hidden="true"
            viewBox="0 0 220 44"
            className="pointer-events-none absolute bottom-0 left-1/2 hidden h-10 w-52 -translate-x-1/2 opacity-85 lg:block"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M10 44C42 40 74 22 110 4C146 22 178 40 210 44H10Z"
              fill={theme === "arctic" ? "#1e4b6e" : "#7f9fb1"}
              fillOpacity={theme === "arctic" ? "0.55" : "0.45"}
              stroke={theme === "arctic" ? "#38bdf8" : "#5c7e92"}
              strokeWidth="1"
            />
            <path
              d="M110 4L92 17L101 15L107 20L114 15L121 19L128 16L110 4Z"
              fill={theme === "arctic" ? "#cffafe" : "#fdfbf6"}
            />
          </svg>
        )}
        {/* Left: the Codeforces 3-Bar logo */}
        <div className="flex items-center gap-3 sm:gap-4">
          <CodeforcesBarsLogo />
        </div>

        {/* Right: Controls (notifications, theme toggle, Enter | Register) */}
        <div className="flex items-center gap-2 sm:gap-2.5 text-xs font-sans">
          {/* Server Time Pill */}
          <div className="winter-pill hidden lg:flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1 text-[11px] text-gray-500 dark:text-gray-400 font-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>Server time:</span>
            <span className="font-semibold text-gray-700 dark:text-gray-300">{serverTime || "—"}</span>
          </div>

          <NotificationsBell tone="bar" />

          {/* Theme switcher — on a phone it lives in the top strip instead. */}
          {themeToggle(`${boxedThemeToggle} hidden lg:inline-flex`)}

          {/* Auth Pill: User | Logout or Enter | Register */}
          <div className="winter-pill flex items-center gap-2 rounded-full border border-gray-200/80 bg-white/70 px-3 py-1 dark:border-zinc-700/80 dark:bg-zinc-800/70">
            {status === "loading" ? (
              // Not a guest and not a member until the session answers.
              <span className="h-4 w-24 animate-pulse rounded bg-gray-200 dark:bg-zinc-700" aria-hidden="true" />
            ) : session?.user ? (
              <div className="flex items-center gap-2.5">
                {/* The account names itself with its username and opens his own
                 *  profile — the dashboard has its own tab for every role now. */}
                <Link
                  href={
                    session.user.username
                      ? `/profile/${encodeURIComponent(session.user.username)}`
                      : roleHome(role)
                  }
                  className={cn(
                    "cf-nav-tab flex items-center gap-1 font-bold hover:underline",
                    // The colour the founder painted his community role with names him
                    // here too; without one the navbar keeps its own CF link blue.
                    // `cf-nav-tab` is what stops the classic theme's global anchor rule
                    // from repainting the colour back to link blue.
                    titleColorClass(session.user.titleColor) ?? "text-sky-700 dark:text-sky-400"
                  )}
                >
                  <span>{session.user.username ?? session.user.name ?? "My profile"}</span>
                </Link>
                <span className="text-gray-500 dark:text-gray-400">|</span>
                <Button
                  onClick={() => signOut({ callbackUrl: "/" })}
                  variant="ghost"
                  className="h-auto cursor-pointer bg-transparent px-0 py-0 font-normal text-gray-600 hover:bg-transparent hover:text-red-600 dark:text-gray-400"
                  title="Sign out"
                >
                  Logout
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 font-bold">
                <Link
                  href="/login"
                  className="text-sky-700 dark:text-sky-400 hover:underline"
                >
                  Enter
                </Link>
                <span className="text-gray-500 dark:text-gray-400 font-normal">|</span>
                <Link
                  href="/register"
                  className="text-sky-700 dark:text-sky-400 hover:underline"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Iconic Codeforces Tab Navigation Menu — the underline strip a desktop
       *  screen reads under the logo; a phone folds the same tabs into ☰. */}
      <div className="hidden border-t border-gray-300 bg-gray-100 transition-colors duration-300 ease-in-out dark:border-zinc-800 dark:bg-zinc-800 lg:block">
        <div className="mx-auto max-w-[1240px] px-4">
          <nav className="flex items-center gap-0.5 overflow-visible py-1.5">
            {navTabs.map((tab) => renderTab(tab, false))}
          </nav>
        </div>
      </div>
    </header>
  );
}
