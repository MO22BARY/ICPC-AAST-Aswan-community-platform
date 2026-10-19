// src/components/dashboard/SquadsTable.tsx
"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreateSquadForm } from "@/components/dashboard/CreateSquadForm";
import { CreateSheetForm } from "@/components/dashboard/CreateSheetForm";
import { SearchInput } from "@/components/forms/search-input";
import { StatusPill } from "@/components/data-display/status-pill";
import { TableEmptyRow } from "@/components/feedback/empty-state";
import { Users, MapPin } from "lucide-react";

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
      return <StatusPill color="emerald">Level 0</StatusPill>;
    }
    if (name.includes("0.5") || name.includes("Accelerated")) {
      return <StatusPill color="sky">Level 0.5</StatusPill>;
    }
    if (name.includes("Intermediate") || name.includes("Level 1") || name.includes("1)")) {
      return <StatusPill color="purple">Level 1</StatusPill>;
    }
    return <StatusPill color="amber">Cohort</StatusPill>;
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Squad Controls Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border rounded-lg p-3 shadow-xs">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search training groups by name or focus..."
          className="flex-1 max-w-sm"
        />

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
          <Table className="min-w-[700px] text-sm">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="p-3.5">Training Group &amp; Level</TableHead>
                <TableHead className="w-48 p-3.5">Lab Location</TableHead>
                <TableHead className="w-36 p-3.5">Trainees</TableHead>
                <TableHead className="p-3.5">Curriculum Focus</TableHead>
                <TableHead className="w-52 p-3.5 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {filteredSquads.map((squad) => {
                const room = null;

                return (
                  <TableRow key={squad.id}>
                    {/* Squad Details */}
                    <TableCell className="p-3.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-foreground text-xs sm:text-sm">{squad.name}</p>
                          {getLevelBadge(squad.name)}
                        </div>
                        <p className="text-[11px] text-muted-foreground font-mono">
                          ID: {squad.id}
                        </p>
                      </div>
                    </TableCell>

                    {/* Lab Room */}
                    <TableCell className="p-3.5">
                      <div className="flex items-center gap-1.5 font-medium text-foreground text-xs">
                        <MapPin className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span>{room}</span>
                      </div>
                    </TableCell>

                    {/* Members Count */}
                    <TableCell className="p-3.5">
                      <div className="flex items-center gap-1.5 font-mono">
                        <Badge
                          variant="secondary"
                          className="font-bold font-mono text-xs px-2 py-0.5 border"
                        >
                          <Users className="w-3 h-3 mr-1 text-emerald-500" />
                          {squad.memberCount} members
                        </Badge>
                      </div>
                    </TableCell>

                    {/* Focus / Description */}
                    <TableCell className="p-3.5">
                      <p className="text-muted-foreground text-xs line-clamp-2 max-w-md">
                        {squad.description || "Training group curriculum and problem sets."}
                      </p>
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="p-3.5 text-right">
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
                    </TableCell>
                  </TableRow>
                );
              })}

              {filteredSquads.length === 0 && (
                <TableEmptyRow colSpan={5}>
                  No training groups found matching your search.
                </TableEmptyRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
