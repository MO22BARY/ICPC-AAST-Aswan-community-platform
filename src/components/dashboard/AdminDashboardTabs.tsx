// src/components/dashboard/AdminDashboardTabs.tsx
"use client";

import { useState, useEffect, type ReactNode } from "react";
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
import { ShieldCheck } from "lucide-react";
import { STAFF_TOOL_GLYPHS } from "@/components/layout/staff-tool-glyphs";
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";
import { canManage, isStaff, STAFF_TOOLS, type StaffTool } from "@/lib/roles";
import { SquadRecord } from "@/components/dashboard/AdminGroupsManager";
import { type SheetRecord } from "@/components/dashboard/AdminCodeforcesSheetsManager";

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

interface TabDescriptor {
  key: AdminTabKey;
  /** null marks the tab a role map does not own: the founder's community titles. */
  tool: StaffTool | null;
  icon?: ReactNode;
}

// One list decides which sections exist and in which order; `canManage()` holds the
// role side, so adding a tab here cannot silently hand it to every staff account.
const TABS: TabDescriptor[] = [
  { key: "announcements", tool: "announcements" },
  { key: "learning", tool: "learning" },
  { key: "rooms", tool: "rooms" },
  { key: "groups", tool: "groups" },
  { key: "sheets", tool: "sheets" },
  { key: "xp", tool: "xp" },
  { key: "puzzle", tool: "puzzle" },
  { key: "staff", tool: "staff" },
  { key: "accounts", tool: "accounts" },
  { key: "attention", tool: "attention" },
  {
    key: "roles",
    tool: null,
    icon: <ShieldCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />,
  },
];

// The words and the picture come from the same tables the dashboard cards use, so a
// rename shows up everywhere at once.
function tabLabel(item: TabDescriptor): string {
  return item.tool === null ? "Community roles" : STAFF_TOOLS[item.tool].label;
}

function tabIcon(item: TabDescriptor): ReactNode {
  if (item.tool === null) return item.icon;
  const { Icon, tone } = STAFF_TOOL_GLYPHS[item.tool];
  return <Icon className={`w-3.5 h-3.5 ${tone}`} />;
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
  const visible = allowedTabs(role, canManageRoles);
  const allowedKeys = visible.map((item) => item.key);
  const firstKey = allowedKeys[0] ?? "announcements";

  // Seeded from the URL so a shared /admin?tab=… link paints its section on the
  // first render; a role with no Announcements opens on his own first tool.
  const [tab, setTab] = useState<AdminTabKey>(
    () => parseTabParam(searchParams?.get("tab"), allowedKeys) ?? firstKey
  );

  useEffect(() => {
    const requested = parseTabParam(searchParams.get("tab"), allowedKeys);
    if (requested) setTab(requested);
    // allowedKeys only changes with the viewer, so the role is the real dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, role, canManageRoles]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, canManageRoles]);

  const handleTabClick = (newTab: AdminTabKey) => {
    setTab(newTab);
    window.history.pushState(null, "", `/admin?tab=${newTab}`);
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

  return (
    <div className="space-y-5">
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
        <SegmentedToggle<AdminTabKey>
          ariaLabel="Community settings sections"
          tone="tinted"
          activeClassName="bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
          inactiveClassName="bg-transparent text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:hover:bg-zinc-800 dark:hover:text-white"
          pillClassName="rounded-lg px-3 py-2 whitespace-nowrap transition-colors"
          className="min-w-max flex-nowrap gap-1 whitespace-nowrap"
          value={tab}
          onChange={handleTabClick}
          options={visible.map((item) => ({
            value: item.key,
            icon: tabIcon(item),
            label: <span>{tabLabel(item)}</span>,
          }))}
        />
      </div>

      {tab === "announcements" && <AdminAnnouncementsManager accounts={users} />}

      {tab === "learning" && <AdminLearningHubManager />}

      {tab === "rooms" && (
        <AdminTrainingRoomsManager squads={squadOptions} trainees={trainees} />
      )}

      {tab === "groups" && (
        <AdminGroupsManager initialSquads={squadOptions} allUsers={users} />
      )}

      {tab === "sheets" && <AdminCodeforcesSheetsManager initialSheets={sheets} />}

      {tab === "xp" && (
        <div className="space-y-5">
          {canManage(role, "staff") && <AdminSeasonSettingsManager />}
          <AdminXpAdjustManager trainees={trainees} />
        </div>
      )}

      {tab === "puzzle" && <AdminDailyPuzzleManager />}

      {tab === "staff" && (
        <AdminStaffRolesManager
          staff={staffAccounts}
          trainees={rosterForAccess}
          currentUserId={currentUserId}
        />
      )}

      {tab === "accounts" && (
        <AdminAccountsManager accounts={users} viewer={{ id: currentUserId, role }} />
      )}

      {tab === "attention" && <AdminAttentionManager />}

      {tab === "roles" && canManageRoles && (
        <AdminCommunityRolesManager accounts={communityRoles} />
      )}
    </div>
  );
}
