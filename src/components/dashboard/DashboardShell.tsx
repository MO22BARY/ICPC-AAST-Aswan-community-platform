// src/components/dashboard/DashboardShell.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { Session } from "next-auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { LayoutDashboard, Users, ListChecks, Trophy, LogOut, ShieldCheck, Settings } from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const SETTINGS_ITEM: NavItem = { label: "Settings", href: "/settings", icon: Settings };

const NAV_BY_ROLE: Record<string, NavItem[]> = {
  ADMIN: [
    { label: "Overview", href: "/admin", icon: LayoutDashboard },
    { label: "Users", href: "/admin/users", icon: Users },
    { label: "Squads", href: "/admin/squads", icon: ShieldCheck },
    { label: "Global Roadmap", href: "/admin/roadmap", icon: ListChecks },
    SETTINGS_ITEM,
  ],
  MENTOR: [
    { label: "My Squad", href: "/mentor", icon: LayoutDashboard },
    { label: "Squad Tasks", href: "/mentor/tasks", icon: ListChecks },
    SETTINGS_ITEM,
  ],
  TRAINEE: [
    { label: "Dashboard", href: "/trainee", icon: LayoutDashboard },
    { label: "Global Roadmap", href: "/trainee/roadmap", icon: ListChecks },
    { label: "Squad Tasks", href: "/trainee/squad-tasks", icon: Users },
    SETTINGS_ITEM,
  ],
};

export function DashboardShell({ session, children }: { session: Session; children: React.ReactNode }) {
  const pathname = usePathname();
  const role = session.user.role;
  const navItems = NAV_BY_ROLE[role] ?? [];
  const initials = session.user.name?.slice(0, 2).toUpperCase() ?? "US";

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-64 flex-col border-r bg-muted/40 p-4">
        <div className="mb-6 flex items-center gap-2 px-2 font-bold">
          <Trophy className="h-5 w-5 text-primary" />
          ICPC AAST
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
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 rounded-md border p-3">
          <Avatar>
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 overflow-hidden">
            <p className="truncate text-sm font-medium">{session.user.name}</p>
            <Badge variant="secondary" className="mt-0.5">
              {role}
            </Badge>
          </div>
          <Button variant="ghost" size="icon" onClick={() => signOut({ callbackUrl: "/login" })} title="Sign out">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-8">{children}</main>
    </div>
  );
}
