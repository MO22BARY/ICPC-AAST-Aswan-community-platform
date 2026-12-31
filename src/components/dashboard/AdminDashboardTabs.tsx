// src/components/dashboard/AdminDashboardTabs.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { AdminAnnouncementsManager } from "@/components/dashboard/AdminAnnouncementsManager";
import { AdminLearningHubManager } from "@/components/dashboard/AdminLearningHubManager";
import { AdminTrainingRoomsManager } from "@/components/dashboard/AdminTrainingRoomsManager";
import { AdminGroupsManager } from "@/components/dashboard/AdminGroupsManager";
import { AdminCodeforcesSheetsManager } from "@/components/dashboard/AdminCodeforcesSheetsManager";
import { AdminDailyPuzzleManager } from "@/components/dashboard/AdminDailyPuzzleManager";
import { AdminCampManager } from "@/components/camp/AdminCampManager";
import { AdminProgressManager } from "@/components/dashboard/AdminProgressManager";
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
import { ShieldCheck, type LucideIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  /** The camp's first day, or null in a community that runs none. */
  campStartsOn: string | null;
  /** Every account and its community title — the tab only the founder sees. */
  communityRoles?: CommunityRoleRecord[];
  canManageRoles?: boolean;
}

type AdminTabKey = Exclude<StaffTool, "attendance"> | "roles";
type AdminCategoryKey = "community" | "training" | "operations" | "people";

interface TabDescriptor {
  key: AdminTabKey;
  category: AdminCategoryKey;
  /** null marks the tab a role map does not own: the founder's community titles. */
  tool: StaffTool | null;
}

const CATEGORIES: { key: AdminCategoryKey; label: string }[] = [
  { key: "community", label: "Community" },
  { key: "training", label: "Training" },
  { key: "operations", label: "Operations" },
  { key: "people", label: "People" },
];

// One list decides which sections exist and which category holds them; `canManage()`
// holds the role side, so adding a tab here cannot silently hand it to every staff account.
const TABS: TabDescriptor[] = [
  { key: "announcements", category: "community", tool: "announcements" },
  { key: "attention", category: "community", tool: "attention" },
  { key: "sheets", category: "training", tool: "sheets" },
  { key: "learning", category: "training", tool: "learning" },
  { key: "puzzle", category: "training", tool: "puzzle" },
  { key: "camp", category: "operations", tool: "camp" },
  { key: "groups", category: "operations", tool: "groups" },
  { key: "progress", category: "operations", tool: "progress" },
  { key: "rooms", category: "operations", tool: "rooms" },
  { key: "xp", category: "operations", tool: "xp" },
  { key: "accounts", category: "people", tool: "accounts" },
  { key: "staff", category: "people", tool: "staff" },
  { key: "roles", category: "people", tool: null },
];

// The words and the picture come from the same tables the dashboard cards use, so a
// rename shows up everywhere at once.
function tabLabel(item: TabDescriptor): string {
  if (item.key === "xp") return "XP & Season";
  return item.tool === null ? "Community roles" : STAFF_TOOLS[item.tool].label;
}

function tabIcon(item: TabDescriptor): LucideIcon {
  return item.tool === null ? ShieldCheck : STAFF_TOOL_GLYPHS[item.tool].Icon;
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
  campStartsOn,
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

  useEffect(() => {
    setTab(parseTabParam(searchParams.get("tab"), allowedKeys) ?? firstKey);
  }, [searchParams, allowedKeys, firstKey]);

  // pushState below keeps the router from refetching, so Back/Forward must be
  // read from location directly.
  useEffect(() => {
    const restoreFromUrl = () => {
      setTab(parseTabParam(new URLSearchParams(window.location.search).get("tab"), allowedKeys) ?? firstKey);
    };
    window.addEventListener("popstate", restoreFromUrl);
    return () => window.removeEventListener("popstate", restoreFromUrl);
  }, [allowedKeys, firstKey]);

  const handleTabClick = (newTab: AdminTabKey) => {
    setTab(newTab);
    window.history.pushState(null, "", `/admin?tab=${newTab}`);
  };

  const sections = CATEGORIES.map((category) => ({
    ...category,
    items: visible.filter((item) => item.category === category.key),
  })).filter((category) => category.items.length > 0);

  const staffAccounts: StaffRoleRecord[] = users
    .filter((u) => isStaff(u.role))
    .map((u) => ({ id: u.id, name: u.name, role: u.role }));

  // Only a plain trainee is offered a staff role — an account that already holds
  // one is edited in the list above.
  const rosterForAccess: StaffRoleRecord[] = users
    .filter((u) => !isStaff(u.role))
    .map((u) => ({
      id: u.id,
      name: u.name,
      role: "TRAINEE",
      cfHandle: u.cfHandle,
      group: u.squad?.name,
    }));

  return (
    <div className="lg:grid lg:grid-cols-[208px_minmax(0,1fr)] lg:items-start lg:gap-5">
      {/* Phones: one menu holding every section, so the content starts right under it. */}
      <div className="mb-4 lg:hidden">
        <Select value={tab} onValueChange={(next) => handleTabClick(next as AdminTabKey)}>
          <SelectTrigger
            aria-label="Community settings section"
            className="h-11 rounded-2xl bg-white px-4 text-sm font-bold shadow-sm dark:bg-zinc-900"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sections.map((category) => (
              <SelectGroup key={category.key}>
                <SelectLabel>{category.label}</SelectLabel>
                {category.items.map((item) => (
                  <SelectItem key={item.key} value={item.key} className="py-2">
                    {tabLabel(item)}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>

      <nav
        aria-label="Community settings sections"
        className="hidden space-y-4 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:sticky lg:top-4 lg:block"
      >
        {sections.map((category) => (
          <div key={category.key}>
            <p className="px-2.5 pb-1 text-[11px] font-bold text-gray-500 dark:text-gray-400">
              {category.label}
            </p>
            <ul className="space-y-0.5">
              {category.items.map((item) => {
                const Icon = tabIcon(item);
                const isActive = tab === item.key;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => handleTabClick(item.key)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                        isActive
                          ? "bg-sky-500/15 font-bold text-sky-800 dark:bg-sky-400/15 dark:text-sky-200"
                          : "font-medium text-gray-700 hover:bg-gray-500/10 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-white"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          !isActive && "text-gray-500 dark:text-gray-400"
                        )}
                        aria-hidden="true"
                      />
                      {tabLabel(item)}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="min-w-0 space-y-5">
        {tab === "announcements" && <AdminAnnouncementsManager accounts={users} />}
        {tab === "attention" && <AdminAttentionManager />}
        {tab === "sheets" && <AdminCodeforcesSheetsManager initialSheets={sheets} campStartsOn={campStartsOn} />}
        {tab === "learning" && <AdminLearningHubManager campStartsOn={campStartsOn} />}
        {tab === "puzzle" && <AdminDailyPuzzleManager />}
        {tab === "groups" && <AdminGroupsManager initialSquads={squadOptions} allUsers={users} />}
        {tab === "camp" && <AdminCampManager />}
        {tab === "progress" && <AdminProgressManager squads={squadOptions} />}
        {tab === "rooms" && (
          <AdminTrainingRoomsManager squads={squadOptions} trainees={trainees} />
        )}
        {tab === "xp" && (
          <>
            <AdminXpAdjustManager trainees={trainees.filter((t) => t.id !== currentUserId)} />
            {canManage(role, "staff") && <AdminSeasonSettingsManager />}
          </>
        )}
        {tab === "accounts" && (
          <AdminAccountsManager
            accounts={users}
            viewer={{ id: currentUserId, role, username: users.find((u) => u.id === currentUserId)?.username ?? "" }}
          />
        )}
        {tab === "staff" && (
          <AdminStaffRolesManager
            staff={staffAccounts}
            trainees={rosterForAccess}
            currentUserId={currentUserId}
            canAssign={canManageRoles}
          />
        )}
        {tab === "roles" && canManageRoles && (
          <AdminCommunityRolesManager accounts={communityRoles} />
        )}
      </div>
    </div>
  );
}
