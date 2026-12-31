// src/components/layout/staff-tool-glyphs.ts
import {
  Activity,
  BellRing,
  BookOpen,
  Building2,
  Calendar,
  Coins,
  FileSpreadsheet,
  Megaphone,
  Snowflake,
  Sparkles,
  UserCog,
  UserX,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { StaffTool } from "@/lib/roles";

/**
 * How each staff tool is drawn and named, shared by the community settings tabs and
 * the "Your tools" card so the two never call the same section two different things.
 */
export const STAFF_TOOL_GLYPHS: Record<StaffTool, { Icon: LucideIcon; tone: string }> = {
  announcements: { Icon: Megaphone, tone: "text-sky-600 dark:text-sky-400" },
  learning: { Icon: BookOpen, tone: "text-sky-600 dark:text-sky-400" },
  rooms: { Icon: Building2, tone: "text-amber-500" },
  groups: { Icon: Users, tone: "text-sky-600 dark:text-sky-400" },
  sheets: { Icon: FileSpreadsheet, tone: "text-teal-600 dark:text-teal-400" },
  xp: { Icon: Coins, tone: "text-amber-500" },
  puzzle: { Icon: Sparkles, tone: "text-amber-500" },
  attendance: { Icon: Calendar, tone: "text-sky-600 dark:text-sky-400" },
  staff: { Icon: UserCog, tone: "text-sky-600 dark:text-sky-400" },
  // The one section that undoes an account, so it is drawn in the delete red.
  accounts: { Icon: UserX, tone: "text-red-600 dark:text-red-400" },
  attention: { Icon: BellRing, tone: "text-amber-500" },
  progress: { Icon: Activity, tone: "text-teal-600 dark:text-teal-400" },
  camp: { Icon: Snowflake, tone: "text-sky-600 dark:text-sky-400" },
};
