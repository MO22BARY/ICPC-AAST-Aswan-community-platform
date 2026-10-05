// src/components/dashboard/SquadsTable.tsx
"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreateSquadForm } from "@/components/dashboard/CreateSquadForm";
import { CreateSheetForm } from "@/components/dashboard/CreateSheetForm";
import { getRoomForGroup } from "@/lib/master-plan-data";
import {
  Building2,
  Users,
  MapPin,
  FileSpreadsheet,
  Search,
  ExternalLink,
  Plus,
  BookOpen,
} from "lucide-react";

export interface SquadItem {
  id: string;
  name: string;
  description?: string | null;
  memberCount: number;
  createdAt?: string;
}

interface SquadsTableProps {
  squads: SquadItem[];
  onSelectSquadFilter?: (squadId: string) => void;
  onNavigateToSheets?: () => void;
}

export function SquadsTable({
  squads,
  onSelectSquadFilter,
  onNavigateToSheets,
}: SquadsTableProps) {
  const [search, setSearch] = useState("");

  const filteredSquads = squads.filter((s) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      (s.description && s.description.toLowerCase().includes(q))
    );
  });

  const totalMembers = squads.reduce((acc, s) => acc + s.memberCount, 0);

  const getLevelBadge = (name: string) => {
    if (name.includes("Beginner") || name.includes("Level 0") || name.includes("0)")) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300/40">
          Level 0
        </span>
      );
    }
    if (name.includes("0.5") || name.includes("Accelerated")) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-300/40">
          Level 0.5
        </span>
      );
    }
    if (name.includes("Intermediate") || name.includes("Level 1") || name.includes("1)")) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-300/40">
          Level 1
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300/40">
        Cohort
      </span>
    );
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Squad Controls Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border rounded-lg p-3 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Search training groups by name or focus..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-xs pl-9 pr-3 py-1.5 rounded-md border bg-background text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-xs text-muted-foreground font-mono pr-2 border-r hidden sm:block">
            <span className="font-bold text-foreground">{squads.length}</span> groups •{" "}
            <span className="font-bold text-emerald-600 dark:text-emerald-400">{totalMembers}</span> trainees
          </div>
          <CreateSquadForm />
        </div>
      </div>

      {/* Main Squads Management Table */}
      <Card className="shadow-xs">
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="p-3.5 text-left">Training Group &amp; Level</th>
                <th className="p-3.5 text-left w-48">Lab Location</th>
                <th className="p-3.5 text-left w-36">Trainees</th>
                <th className="p-3.5 text-left">Curriculum Focus</th>
                <th className="p-3.5 text-right w-52">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y text-xs">
              {filteredSquads.map((squad) => {
                const room = getRoomForGroup(squad.name);

                return (
                  <tr key={squad.id} className="hover:bg-muted/30 transition-colors">
                    {/* Squad Details */}
                    <td className="p-3.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-foreground text-xs sm:text-sm">{squad.name}</p>
                          {getLevelBadge(squad.name)}
                        </div>
                        <p className="text-[11px] text-muted-foreground font-mono">
                          ID: {squad.id}
                        </p>
                      </div>
                    </td>

                    {/* Lab Room */}
                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5 font-medium text-foreground text-xs">
                        <MapPin className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span>{room}</span>
                      </div>
                    </td>

                    {/* Members Count */}
                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5 font-mono">
                        <Badge
                          variant="secondary"
                          className="font-bold font-mono text-xs px-2 py-0.5 border"
                        >
                          <Users className="w-3 h-3 mr-1 text-emerald-500" />
                          {squad.memberCount} members
                        </Badge>
                      </div>
                    </td>

                    {/* Focus / Description */}
                    <td className="p-3.5">
                      <p className="text-muted-foreground text-xs line-clamp-2 max-w-md">
                        {squad.description || "Training group curriculum and problem sets."}
                      </p>
                    </td>

                    {/* Actions */}
                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {onSelectSquadFilter && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onSelectSquadFilter(squad.id)}
                            className="h-8 text-xs font-medium border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/30"
                            title="Filter members table by this squad"
                          >
                            <Users className="w-3.5 h-3.5 mr-1" />
                            <span>View Members</span>
                          </Button>
                        )}

                        <CreateSheetForm
                          visibility="SQUAD"
                          squadId={squad.id}
                          triggerLabel="Add Sheet"
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredSquads.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-xs text-muted-foreground">
                    No training groups found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
