// src/components/dashboard/AdminDashboardTabs.tsx
"use client";

import { useState, useEffect, useMemo, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AdminAnnouncementsManager } from "@/components/dashboard/AdminAnnouncementsManager";
import { AdminLearningHubManager } from "@/components/dashboard/AdminLearningHubManager";
import { AdminTrainingRoomsManager } from "@/components/dashboard/AdminTrainingRoomsManager";
import { AdminGroupsManager } from "@/components/dashboard/AdminGroupsManager";
import { AdminCodeforcesSheetsManager } from "@/components/dashboard/AdminCodeforcesSheetsManager";
import { AdminDailyPuzzleManager } from "@/components/dashboard/AdminDailyPuzzleManager";
import { AdminXpAdjustManager } from "@/components/dashboard/AdminXpAdjustManager";
import { AdminSeasonSettingsManager } from "@/components/dashboard/AdminSeasonSettingsManager";
import { AdminAttentionManager } from "@/components/dashboard/AdminAttentionManager";
import {
  AdminStaffRolesManager,
  type StaffRoleRecord,
} from "@/components/dashboard/AdminStaffRolesManager";
import {
  AdminCommunityRolesManager,
  type CommunityRoleRecord,
} from "@/components/dashboard/AdminCommunityRolesManager";
import {
  AdminAccountsManager,
  type AccountRecord,
} from "@/components/dashboard/AdminAccountsManager";
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Megaphone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { STAFF_TOOL_GLYPHS } from "@/components/layout/staff-tool-glyphs";
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import { canManage, isStaff, STAFF_TOOLS, type StaffTool } from "@/lib/roles";
import { SquadRecord } from "@/components/dashboard/AdminGroupsManager";
import { type SheetRecord } from "@/components/dashboard/AdminCodeforcesSheetsManager";
import { cn } from "@/lib/utils";

export interface AdminDashboardTabsProps {
  /** The viewer's role, read back from the database — it picks his sections. */
  role: string;
  currentUserId: string;
  /** Every account: the groups rosters and the delete list both read it. */
  users: AccountRecord[];
  squadOptions: SquadRecord[];
  trainees: TraineeMasterRecord[];
  sheets?: SheetRecord[];
  /** Every account and its community title — the tab only the founder sees. */
  communityRoles?: CommunityRoleRecord[];
  canManageRoles?: boolean;
  // The admin page still passes these; neither tab renders them today.
  squads?: unknown[];
  groups?: unknown[];
}

type AdminTabKey = Exclude<StaffTool, "attendance"> | "roles";
type AdminCategoryKey = "community" | "training" | "operations" | "people";

interface TabDescriptor {
  key: AdminTabKey;
  category: AdminCategoryKey;
  /** null marks the tab a role map does not own: the founder's community titles. */
  tool: StaffTool | null;
  hint: string;
  icon?: ReactNode;
}

interface CategoryDescriptor {
  key: AdminCategoryKey;
  label: string;
  icon: typeof Megaphone;
}

const CATEGORIES: CategoryDescriptor[] = [
  { key: "community", label: "Community", icon: Megaphone },
  { key: "training", label: "Training", icon: BookOpen },
  { key: "operations", label: "Operations & XP", icon: SlidersHorizontal },
  { key: "people", label: "People & Access", icon: Users },
];

// One list decides which sections exist and which category holds them; `canManage()`
// holds the role side, so adding a tab here cannot silently hand it to every staff account.
const TABS: TabDescriptor[] = [
  { key: "announcements", category: "community", tool: "announcements", hint: "Feed posts & pinned notices" },
  { key: "attention", category: "community", tool: "attention", hint: "Sidebar countdown alerts" },
  { key: "sheets", category: "training", tool: "sheets", hint: "Codeforces problem sheets" },
  { key: "learning", category: "training", tool: "learning", hint: "Lectures, slides & recordings" },
  { key: "puzzle", category: "training", tool: "puzzle", hint: "Daily trainee puzzle" },
  { key: "groups", category: "operations", tool: "groups", hint: "Training squads & rosters" },
  { key: "rooms", category: "operations", tool: "rooms", hint: "Lab rooms & schedules" },
  { key: "xp", category: "operations", tool: "xp", hint: "Winter Camp season & manual XP" },
  { key: "accounts", category: "people", tool: "accounts", hint: "User accounts & cleanup" },
  { key: "staff", category: "people", tool: "staff", hint: "Promote or demote staff" },
  {
    key: "roles",
    category: "people",
    tool: null,
    hint: "Custom community titles",
    icon: <ShieldCheck className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />,
  },
];

// The words and the picture come from the same tables the dashboard cards use, so a
// rename shows up everywhere at once.
function tabLabel(item: TabDescriptor): string {
  if (item.key === "xp") return "XP & Season";
  return item.tool === null ? "Community roles" : STAFF_TOOLS[item.tool].label;
}

function tabIcon(item: TabDescriptor): ReactNode {
  if (item.tool === null) return item.icon;
  const { Icon, tone } = STAFF_TOOL_GLYPHS[item.tool];
  return <Icon className={`h-3.5 w-3.5 ${tone}`} />;
}

function allowedTabs(role: string, canManageRoles: boolean): TabDescriptor[] {
  return TABS.filter((item) =>
    item.tool === null ? canManageRoles : canManage(role, item.tool)
  );
}

function parseTabParam(
  value: string | null | undefined,
  allowed: AdminTabKey[]
): AdminTabKey | null {
  const candidate = value?.toLowerCase();
  // A hand-typed ?tab= only ever selects a section this viewer may open.
  return allowed.find((tab) => tab === candidate) ?? null;
}

export function AdminDashboardTabs({
  role,
  currentUserId,
  users,
  squadOptions,
  trainees,
  sheets = [],
  communityRoles = [],
  canManageRoles = false,
}: AdminDashboardTabsProps) {
  const searchParams = useSearchParams();
  const visible = useMemo(
    () => allowedTabs(role, canManageRoles),
    [role, canManageRoles]
  );
  const allowedKeys = useMemo(() => visible.map((item) => item.key), [visible]);
  const firstKey = allowedKeys[0] ?? "announcements";

  // Seeded from the URL so a shared /admin?tab=… link paints its section on the
  // first render; a role with no Announcements opens on his own first tool.
  const [tab, setTab] = useState<AdminTabKey>(
    () => parseTabParam(searchParams?.get("tab"), allowedKeys) ?? firstKey
  );
  const [quickFilter, setQuickFilter] = useState("");

  useEffect(() => {
    const requested = parseTabParam(searchParams.get("tab"), allowedKeys);
    if (requested) setTab(requested);
  }, [searchParams, allowedKeys]);

  // pushState below keeps the router from refetching, so Back/Forward must be
  // read from location directly.
  useEffect(() => {
    const restoreFromUrl = () => {
      const requested = parseTabParam(
        new URLSearchParams(window.location.search).get("tab"),
        allowedKeys
      );
      if (requested) setTab(requested);
    };
    window.addEventListener("popstate", restoreFromUrl);
    return () => window.removeEventListener("popstate", restoreFromUrl);
  }, [allowedKeys]);

  const handleTabClick = (newTab: AdminTabKey) => {
    setTab(newTab);
    setQuickFilter("");
    window.history.pushState(null, "", `/admin?tab=${newTab}`);
  };

  const activeDescriptor = visible.find((item) => item.key === tab) ?? visible[0];
  const activeCategory: AdminCategoryKey = activeDescriptor?.category ?? "community";

  const visibleCategories = useMemo(
    () =>
      CATEGORIES.filter((cat) =>
        visible.some((item) => item.category === cat.key)
      ),
    [visible]
  );

  const subTabs = useMemo(
    () => visible.filter((item) => item.category === activeCategory),
    [visible, activeCategory]
  );

  const filteredTabs = useMemo(() => {
    const q = quickFilter.trim().toLowerCase();
    if (!q) return [];
    return visible.filter((item) => {
      const label = tabLabel(item).toLowerCase();
      return (
        label.includes(q) ||
        item.key.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q)
      );
    });
  }, [quickFilter, visible]);

  const handleCategoryClick = (category: AdminCategoryKey) => {
    const firstInCategory = visible.find((item) => item.category === category);
    if (firstInCategory) handleTabClick(firstInCategory.key);
  };

  const staffAccounts: StaffRoleRecord[] = users
    .filter((u) => isStaff(u.role))
    .map((u) => ({ id: u.id, name: u.name, role: u.role }));

  // Only a plain trainee is offered a staff role — an account that already holds
  // one is edited in the list above.
  const rosterForAccess: StaffRoleRecord[] = trainees
    .filter((t) => !isStaff(t.role))
    .map((t) => ({
      id: t.id,
      name: t.name,
      role: "TRAINEE",
      cfHandle: t.cfHandle,
      group: t.group,
    }));

  const showAttendanceShortcut =
    activeCategory === "operations" && canManage(role, "attendance");

  return (
    <div className="space-y-5">
      {/* 2-Tier Grouped Navigation Shell */}
      <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 space-y-3">
        {/* Tier 1: Category Pills + Quick-Jump Filter */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Community settings categories"
            className="flex flex-wrap items-center gap-1.5"
          >
            {visibleCategories.map((cat) => {
              const Icon = cat.icon;
              const isSelected = cat.key === activeCategory && !quickFilter.trim();
              const count = visible.filter((t) => t.category === cat.key).length;
              return (
                <button
                  key={cat.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleCategoryClick(cat.key)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                    isSelected
                      ? "bg-sky-600 text-white shadow-xs dark:bg-sky-500 dark:text-slate-950"
                      : "bg-gray-100/80 text-gray-700 hover:bg-gray-200/80 hover:text-gray-900 dark:bg-zinc-800/80 dark:text-gray-300 dark:hover:bg-zinc-700/80 dark:hover:text-white"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{cat.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 font-mono text-[10px]",
                      isSelected
                        ? "bg-white/20 text-current"
                        : "bg-black/5 text-gray-500 dark:bg-white/10 dark:text-gray-400"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Quick-Jump Search across all allowed sections */}
          {visible.length > 3 && (
            <div className="relative w-full lg:w-56">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500 dark:text-gray-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={quickFilter}
                onChange={(e) => setQuickFilter(e.target.value)}
                placeholder="Jump to setting…"
                aria-label="Filter community settings sections"
                className="w-full rounded-lg border border-gray-200 bg-gray-50/80 py-1.5 pl-8 pr-7 text-xs text-gray-900 placeholder:text-gray-400 focus:border-sky-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-gray-100"
              />
              {quickFilter && (
                <button
                  type="button"
                  onClick={() => setQuickFilter("")}
                  aria-label="Clear section filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Tier 2: Sub-tabs for active category (or quick-filter matches) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200/80 pt-2.5 dark:border-zinc-800/80">
          {quickFilter.trim() ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {filteredTabs.length > 0 ? (
                filteredTabs.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleTabClick(item.key)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                      tab === item.key
                        ? "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-500/50 dark:bg-sky-950/50 dark:text-cyan-200"
                        : "border-gray-200 bg-transparent text-gray-700 hover:bg-gray-100 dark:border-zinc-700 dark:text-gray-200 dark:hover:bg-zinc-800"
                    )}
                  >
                    {tabIcon(item)}
                    <span>{tabLabel(item)}</span>
                    <span className="text-[10px] font-normal text-gray-500 dark:text-gray-400">
                      · {item.hint}
                    </span>
                  </button>
                ))
              ) : (
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  No matching section for &ldquo;{quickFilter}&rdquo;.
                </span>
              )}
            </div>
          ) : (
            <div
              role="tablist"
              aria-label="Category sections"
              className="flex flex-wrap items-center gap-1.5"
            >
              {subTabs.map((item) => {
                const isActive = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleTabClick(item.key)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                      isActive
                        ? "bg-sky-50 text-sky-700 ring-1 ring-sky-300 dark:bg-sky-950/50 dark:text-cyan-200 dark:ring-cyan-400/45"
                        : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-zinc-800/80 dark:hover:text-white"
                    )}
                  >
                    {tabIcon(item)}
                    <span>{tabLabel(item)}</span>
                  </button>
                );
              })}

              {showAttendanceShortcut && (
                <Link
                  href="/admin/attendance"
                  className="cf-nav-tab inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-600 transition-colors hover:border-sky-400 hover:text-sky-700 dark:border-zinc-700 dark:text-gray-300 dark:hover:border-cyan-400/60 dark:hover:text-cyan-200"
                >
                  <Calendar className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Attendance</span>
                  <ArrowUpRight className="h-3 w-3 opacity-70" />
                </Link>
              )}
            </div>
          )}

          {activeDescriptor && !quickFilter.trim() && (
            <span className="hidden text-[11px] text-gray-500 dark:text-gray-400 md:inline">
              {activeDescriptor.hint}
            </span>
          )}
        </div>
      </div>

      {/* Active Section Canvas */}
      {tab === "xp" ? (
        <div className="space-y-5">
          {canManage(role, "staff") && <AdminSeasonSettingsManager />}
          <AdminXpAdjustManager trainees={trainees} />
        </div>
      ) : tab === "staff" ? (
        <AdminStaffRolesManager
          staff={staffAccounts}
          trainees={rosterForAccess}
          currentUserId={currentUserId}
        />
      ) : tab === "accounts" ? (
        <AdminAccountsManager accounts={users} viewer={{ id: currentUserId, role }} />
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
          {tab === "announcements" && <AdminAnnouncementsManager accounts={users} />}

          {tab === "learning" && <AdminLearningHubManager />}

          {tab === "rooms" && (
            <AdminTrainingRoomsManager squads={squadOptions} trainees={trainees} />
          )}

          {tab === "groups" && (
            <AdminGroupsManager initialSquads={squadOptions} allUsers={users} />
          )}

          {tab === "sheets" && <AdminCodeforcesSheetsManager initialSheets={sheets} />}

          {tab === "puzzle" && <AdminDailyPuzzleManager />}

          {tab === "attention" && <AdminAttentionManager />}

          {tab === "roles" && canManageRoles && (
            <AdminCommunityRolesManager accounts={communityRoles} />
          )}
        </div>
      )}
    </div>
  );
}
