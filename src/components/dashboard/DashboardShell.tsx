// src/components/dashboard/DashboardShell.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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

  // Mobile drawer state — the sidebar is a fixed-width column on desktop but an
  // off-canvas slide-in drawer below the `md` breakpoint (there just isn't room
  // for a permanent 256px rail next to real content on a phone screen).
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  // Close the drawer automatically whenever the route changes (e.g. after
  // tapping a nav link) so it never stays open covering the new page.
  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [pathname]);

  const sidebarContent = (
    <>
      <div className="mb-6 flex items-center justify-between gap-2 px-2 font-bold">
        <span className="flex items-center gap-2">
          <Trophy className="h-5 w-5 shrink-0 text-primary" />
          ICPC AAST
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={() => setIsMobileNavOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      <nav className="flex flex-1 flex-col gap-1">
        {navItems.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-3 rounded-md border p-3">
        <Avatar className="shrink-0">
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1 overflow-hidden">
          <p className="truncate text-sm font-medium">{session.user.name}</p>
          <Badge variant="secondary" className="mt-0.5">
            {role}
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0"
          onClick={() => signOut({ callbackUrl: "/login" })}
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </>
  );

  return (
    <div className="dashboard-theme flex min-h-screen flex-col md:flex-row">
      {/* Mobile top bar — hamburger trigger, only rendered below `md`. */}
      <header className="flex items-center justify-between border-b border-[#e2d5be] bg-[#f6efe1]/90 p-4 md:hidden">
        <span className="flex items-center gap-2 font-bold">
          <Trophy className="h-5 w-5 text-primary" />
          ICPC AAST
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsMobileNavOpen(true)}
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </header>

      {/* Desktop sidebar — static column, always visible at `md` and up. */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#e2d5be] bg-[#f6efe1]/90 p-4 md:flex">{sidebarContent}</aside>

      {/* Mobile sidebar — off-canvas drawer + backdrop, only mounted below `md`. */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/50 transition-opacity md:hidden",
          isMobileNavOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={() => setIsMobileNavOpen(false)}
        aria-hidden={!isMobileNavOpen}
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r bg-background p-4 shadow-lg transition-transform md:hidden",
          isMobileNavOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">{children}</main>
    </div>
  );
}
