// src/components/dashboard/DashboardShell.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { Session } from "next-auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  ListChecks,
  Trophy,
  LogOut,
  ShieldCheck,
  Settings,
  Menu,
  X,
  ExternalLink,
  Code2,
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const SCOREBOARD_ITEM: NavItem = { label: "Scoreboard", href: "/scoreboard", icon: Trophy };
const SETTINGS_ITEM: NavItem = { label: "Settings", href: "/settings", icon: Settings };

const NAV_BY_ROLE: Record<string, NavItem[]> = {
  ADMIN: [
    { label: "Overview", href: "/admin", icon: LayoutDashboard },
    { label: "Users", href: "/admin/users", icon: Users },
    { label: "Squads", href: "/admin/squads", icon: ShieldCheck },
    { label: "Global Roadmap", href: "/admin/roadmap", icon: ListChecks },
    SCOREBOARD_ITEM,
    SETTINGS_ITEM,
  ],
  MENTOR: [
    { label: "My Squad", href: "/mentor", icon: LayoutDashboard },
    { label: "Squad Tasks", href: "/mentor/tasks", icon: ListChecks },
    SCOREBOARD_ITEM,
    SETTINGS_ITEM,
  ],
  TRAINEE: [
    { label: "Dashboard", href: "/trainee", icon: LayoutDashboard },
    { label: "Global Roadmap", href: "/trainee/roadmap", icon: ListChecks },
    { label: "Squad Tasks", href: "/trainee/squad-tasks", icon: Users },
    SCOREBOARD_ITEM,
    SETTINGS_ITEM,
  ],
};

export function DashboardShell({ session, children }: { session: Session; children: React.ReactNode }) {
  const pathname = usePathname();
  const role = session.user.role;
  const navItems = NAV_BY_ROLE[role] ?? [];
  const initials = session.user.name?.slice(0, 2).toUpperCase() ?? "US";

  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [pathname]);

  const roleBadgeColor =
    role === "ADMIN"
      ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
      : role === "MENTOR"
      ? "bg-sky-500/20 text-sky-300 border-sky-500/30"
      : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";

  const sidebarContent = (
    <>
      <div className="mb-6 flex items-center justify-between gap-2 px-2">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="relative h-8 w-8 rounded-lg overflow-hidden border border-sky-500/30 bg-slate-900 flex items-center justify-center">
            <Image
              src="/images/aswan-badge.png"
              alt="ICPC Aswan"
              fill
              sizes="32px"
              className="object-contain p-0.5"
            />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-extrabold tracking-tight text-white group-hover:text-sky-400 transition-colors">
              ICPC <span className="text-sky-400">AAST</span>
            </span>
            <span className="text-[9px] uppercase tracking-wider text-slate-400 -mt-0.5">
              Aswan Platform
            </span>
          </div>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden text-slate-400 hover:text-white"
          onClick={() => setIsMobileNavOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      <nav className="flex flex-1 flex-col gap-1.5">
        <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Navigation
        </div>
        {navItems.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150",
                active
                  ? "bg-sky-500/15 text-sky-300 border border-sky-500/30 shadow-xs"
                  : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active ? "text-sky-400" : "text-slate-500")} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        <div className="pt-4 px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          External
        </div>
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 transition-colors"
        >
          <ExternalLink className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="truncate">Public Portal</span>
        </Link>
      </nav>

      <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3 mt-auto">
        <Avatar className="h-9 w-9 shrink-0 border border-slate-700 bg-slate-800 text-sky-400">
          <AvatarFallback className="bg-slate-800 text-xs font-bold text-sky-300">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1 overflow-hidden">
          <p className="truncate text-xs font-semibold text-slate-200">{session.user.name}</p>
          <Badge variant="outline" className={cn("mt-0.5 text-[9px] font-bold px-1.5 py-0", roleBadgeColor)}>
            {role}
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 text-slate-400 hover:text-red-400 hover:bg-red-500/10 h-8 w-8"
          onClick={() => signOut({ callbackUrl: "/login" })}
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </>
  );

  return (
    <div className="dashboard-theme flex min-h-screen flex-col md:flex-row bg-[#080c14] text-slate-100">
      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b border-slate-800 bg-slate-950/90 p-4 backdrop-blur-xl md:hidden">
        <Link href="/" className="flex items-center gap-2 font-bold text-white">
          <Trophy className="h-5 w-5 text-sky-400" />
          <span>ICPC AAST Aswan</span>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsMobileNavOpen(true)}
          aria-label="Open menu"
          className="text-slate-300"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </header>

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800/80 bg-slate-950/70 backdrop-blur-xl p-4 md:flex">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity md:hidden",
          isMobileNavOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={() => setIsMobileNavOpen(false)}
        aria-hidden={!isMobileNavOpen}
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-800 bg-slate-950 p-4 shadow-2xl transition-transform md:hidden",
          isMobileNavOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 bg-[#080c14]">
        {children}
      </main>
    </div>
  );
}
