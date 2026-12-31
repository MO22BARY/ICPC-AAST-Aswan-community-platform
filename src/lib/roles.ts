// src/lib/roles.ts
// One place that decides who is staff and, for every staff tool, which roles may
// open it. Safe to import from client components: roles are compared as strings,
// so no Prisma runtime value is pulled in.

import type { Prisma } from "@prisma/client";
import { COMMUNITY } from "@/config/community";
import { FOUNDER_USERNAME, isFounder } from "@/lib/founder";

/** Every role the platform knows, so a route guard never re-lists them by hand. */
export const ALL_ROLES = ["ADMIN", "TRAINEE", "OPERATION", "TRAINING", "SCIENTIFIC"];

/** Everything except a plain trainee — every page and route that means "staff" uses it. */
export const STAFF_ROLES = ALL_ROLES.filter((role) => role !== "TRAINEE");

/**
 * What each staff account is allowed to run. `announcements` and `staff` belong to
 * the Admin alone; the community title tab is not here at all because the founder
 * account, not a role, owns it.
 */
export type StaffTool =
  | "announcements"
  | "learning"
  | "rooms"
  | "groups"
  | "sheets"
  | "xp"
  | "puzzle"
  | "attendance"
  | "staff"
  | "accounts"
  | "attention"
  | "progress"
  | "camp";

interface StaffToolInfo {
  /** The words the settings page and the dashboard cards both show for this tool. */
  label: string;
  href: string;
  roles: string[];
}

/** Tab order on the community settings page, so every role sees his tools in it. */
export const STAFF_TOOLS: Record<StaffTool, StaffToolInfo> = {
  announcements: { label: "Announcements", href: "/admin?tab=announcements", roles: ["ADMIN"] },
  learning: { label: "Materials", href: "/admin?tab=learning", roles: ["ADMIN", "TRAINING"] },
  rooms: { label: "Rooms", href: "/admin?tab=rooms", roles: ["ADMIN", "OPERATION"] },
  groups: { label: "Groups", href: "/admin?tab=groups", roles: ["ADMIN", "OPERATION"] },
  sheets: { label: "Sheets", href: "/admin?tab=sheets", roles: ["ADMIN", "SCIENTIFIC"] },
  xp: { label: "XP", href: "/admin?tab=xp", roles: ["ADMIN", "OPERATION"] },
  puzzle: { label: "Daily puzzle", href: "/admin?tab=puzzle", roles: ["ADMIN", "TRAINING"] },
  attendance: { label: "Attendance", href: "/admin/attendance", roles: ["ADMIN", "OPERATION"] },
  staff: { label: "Staff roles", href: "/admin?tab=staff", roles: ["ADMIN"] },
  // Listed last so adding it cannot move any other role's first section.
  accounts: { label: "Accounts", href: "/admin?tab=accounts", roles: ["ADMIN", "OPERATION"] },
  // The sidebar's countdown block. Whoever runs the competitive calendar owns it.
  attention: { label: "Pay attention", href: "/admin?tab=attention", roles: ["ADMIN", "SCIENTIFIC"] },
  // Read only: whoever trains, teaches or runs the lab follows the same trainees.
  progress: { label: "Progress", href: "/admin?tab=progress", roles: STAFF_ROLES },
  // Accepting somebody puts them in a group, so whoever runs the groups reviews the requests.
  camp: { label: COMMUNITY.season.name, href: "/admin?tab=camp", roles: ["ADMIN", "OPERATION"] },
};

/**
 * Who opens a Champions League edition, seeds the pots and holds the draw. It is
 * run from its own page, so it is not a section of the /admin tabs above.
 */
const CHAMPIONS_HOST_ROLES = ["ADMIN", "SCIENTIFIC"];

export function canHostChampions(role?: string | null): boolean {
  return !!role && CHAMPIONS_HOST_ROLES.includes(role);
}

const TOOL_ORDER: StaffTool[] = Object.keys(STAFF_TOOLS) as StaffTool[];

/** Staff, as opposed to a trainee — used wherever a trainee only sees his own group. */
export function isStaff(role?: string | null): boolean {
  return !!role && STAFF_ROLES.includes(role);
}

/**
 * A trainee is anyone who trains here: the TRAINEE role, plus a staff account the
 * owner put in a training group — those keep their staff powers and are ranked,
 * take attendance and earn XP exactly like the rest of their group.
 */
export function isTrainee(user?: { role?: string | null; squadId?: string | null } | null): boolean {
  return user?.role === "TRAINEE" || !!user?.squadId;
}

/** The Prisma `where` twin of isTrainee(), for every list that counts trainees. */
export function traineeWhere(): Prisma.UserWhereInput {
  return { OR: [{ role: "TRAINEE" }, { squadId: { not: null } }] };
}

/** May this role open this tool? Trainees hold no staff tool. */
export function canManage(role: string | null | undefined, tool: StaffTool): boolean {
  return !!role && STAFF_TOOLS[tool].roles.includes(role);
}

/** Every tool this role runs, in the order the settings page shows them. */
export function toolsFor(role?: string | null): StaffTool[] {
  return TOOL_ORDER.filter((tool) => canManage(role, tool));
}

/** The community-settings page a role belongs on — his first section, never a blank one. */
export function settingsHome(role?: string | null): string {
  // Attendance is a page of its own, so it is not a section of the settings tabs.
  const first = toolsFor(role).find((tool) => tool !== "attendance");
  return first ? STAFF_TOOLS[first].href : "/admin";
}

/** Where a role lands after signing in, or when he opens a page he may not run. */
export function roleHome(role?: string | null): string {
  if (role === "ADMIN") return "/admin";
  if (role === "OPERATION") return "/admin/attendance";
  return isStaff(role) ? settingsHome(role) : "/trainee";
}

/** Admins and operations staff may take attendance for trainees. */
export function canTakeAttendance(role?: string | null): boolean {
  return canManage(role, "attendance");
}

/**
 * Why this account may not delete that one, or null when he may. A delete is
 * permanent — the attendance, XP and solve rows all hang off the account and go
 * with it — so the rule lives here and the settings page disables exactly the
 * buttons the API would reject.
 */
export function accountDeleteBlockReason(
  viewer: { id: string; role: string },
  target: { id: string; username: string; role: string }
): string | null {
  if (target.id === viewer.id) return "You cannot delete your own account.";
  if (isFounder(target.username)) {
    return `${FOUNDER_USERNAME} is the founder account and cannot be deleted.`;
  }
  if (isStaff(target.role) && !canManage(viewer.role, "staff")) {
    return "Only an Admin removes a staff account.";
  }
  return null;
}

/**
 * Why this account may not set that one a new password, or null when it may. Whoever knows the
 * password holds the account, so an admin's is the founder's to reset and the founder's is nobody's.
 */
export function passwordResetBlockReason(
  viewer: { id: string; username: string; role: string },
  target: { id: string; username: string; role: string }
): string | null {
  if (!canManage(viewer.role, "staff")) return "Only an Admin resets a password.";
  if (target.id === viewer.id) return "Change your own password in Settings.";
  if (isFounder(target.username)) return `The ${FOUNDER_USERNAME} account is not reset from here.`;
  if (target.role === "ADMIN" && !isFounder(viewer.username)) {
    return `Only ${FOUNDER_USERNAME} resets another admin's password.`;
  }
  return null;
}

export function roleLabel(role?: string | null): string {
  if (role === "ADMIN") return "Admin";
  if (role === "OPERATION") return "Operation";
  if (role === "TRAINING") return "Training";
  if (role === "SCIENTIFIC") return "Scientific";
  return "Trainee";
}
