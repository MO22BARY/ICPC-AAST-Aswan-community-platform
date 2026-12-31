// src/components/master-plan/LearningHubCard.tsx
"use client";

import React, { useState, useMemo, useEffect } from "react";
import { type LearningTopic, useLearningMaterials } from "@/lib/learning-materials-store";
import {
  BookOpen,
  Video,
  FileText,
  ExternalLink,
  Layers,
  GraduationCap,
  Calendar,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { COMMUNITY } from "@/config/community";
import { AUTHORABLE_LEVELS, levelBadgeLabel, levelGroupLabel } from "@/lib/squad-level";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/data-display/status-pill";
import { EmptyState } from "@/components/feedback/empty-state";
import { LoadFailed } from "@/components/feedback/load-failed";

export interface LearningHubCardProps {
  currentLevel?: number | null; // 1 or 2 — null shows every level (admin preview) or none (unmarked squad)
  groupName?: string; // e.g. "Lvl 1 Saturday" — missing while the trainee has no group
  showLevelSelector?: boolean; // false by default (trainee view shows only current level)
}

/** Where a link leads, "docs.google.com", instead of a guess at what is behind it. */
function siteOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function LearningHubCard({
  currentLevel = null,
  groupName,
  showLevelSelector = false,
}: LearningHubCardProps) {
  const { topics, failed, refetch } = useLearningMaterials(showLevelSelector ? "all" : "mine");

  // If level selector is enabled (e.g. for admin preview), allow switching;
  // otherwise lock to currentLevel. Keep the local selection in sync with the
  // prop so an external level change (from the manager) is reflected here.
  const [selectedLevel, setSelectedLevel] = useState<number | "all">(currentLevel ?? "all");
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>("");
  const [detailsOpen, setDetailsOpen] = useState(true);

  useEffect(() => {
    setSelectedLevel(currentLevel ?? "all");
    setSelectedMaterialId("");
  }, [currentLevel]);

  // Determine active level filter
  const activeLevel = showLevelSelector ? selectedLevel : currentLevel;

  // A member's own topics arrive as they are, and may hold two levels: the camp's and the one
  // trained at before it. Only the staff preview picks among all of them.
  const filteredMaterials = useMemo(
    () => (topics ?? []).filter((m) => !showLevelSelector || activeLevel === "all" || m.level === activeLevel),
    [topics, activeLevel, showLevelSelector]
  );
  const seasons = [true, false]
    .map((camp) => ({ camp, materials: filteredMaterials.filter((m) => m.camp === camp) }))
    .filter((season) => season.materials.length > 0);

  // Selected topic within the filtered materials
  const selectedMaterial: LearningTopic | undefined = useMemo(() => {
    if (selectedMaterialId) {
      const match = filteredMaterials.find((m) => m.id === selectedMaterialId);
      if (match) return match;
    }
    return filteredMaterials[0];
  }, [filteredMaterials, selectedMaterialId]);

  // Level display name
  const levelDisplayName = useMemo(() => {
    if (groupName) return groupName;
    if (activeLevel === "all") return "All levels";
    const authorable = AUTHORABLE_LEVELS.find((level) => level === activeLevel);
    if (authorable !== undefined) return levelGroupLabel(authorable);
    return "Level not set";
  }, [groupName, activeLevel]);

  return (
    <div className="space-y-4 font-sans">
      <div className="rounded-lg border border-gray-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
        {/* Header */}
        <div className="bg-gray-100 dark:bg-zinc-800 px-4 py-3 border-b border-gray-300 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h2 className="font-bold text-sm text-gray-900 dark:text-gray-100">
              Learning Hub &amp; Weekly Materials
            </h2>
          </div>
          
          <div className="flex items-center gap-2 text-xs">
            <StatusPill
              color="sky"
              icon={<GraduationCap className="h-3.5 w-3.5" />}
            >
              {levelDisplayName}
            </StatusPill>
            <span className="text-gray-500 dark:text-zinc-400 font-mono text-[11px]">
              {filteredMaterials.length} {filteredMaterials.length === 1 ? "Week" : "Weeks"}
            </span>
          </div>
        </div>

        {/* Optional Admin Level Selector (shown only if showLevelSelector is true) */}
        {showLevelSelector && (
          <div className="px-4 py-2.5 bg-gray-50 dark:bg-zinc-950 border-b border-gray-200 dark:border-zinc-800 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] font-semibold text-gray-500 dark:text-zinc-400 mr-1">Switch Level:</span>
            {(["all", ...AUTHORABLE_LEVELS] as const).map((level) => (
              <Button
                key={String(level)}
                onClick={() => {
                  setSelectedLevel(level);
                  setSelectedMaterialId("");
                }}
                variant={selectedLevel === level ? "primaryBlue" : "outline"}
                className={cn(
                  "h-auto rounded px-2.5 py-1 font-bold text-xs cursor-pointer",
                  selectedLevel !== level &&
                    "border-gray-300 bg-white text-gray-700 hover:border-sky-500 hover:bg-white hover:text-gray-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-gray-300 dark:hover:bg-zinc-900 dark:hover:text-gray-300"
                )}
              >
                {level === "all" ? "All levels" : levelBadgeLabel(level)}
              </Button>
            ))}
          </div>
        )}

        {failed && !topics ? (
          <LoadFailed what="The materials" onRetry={refetch} />
        ) : !topics ? (
          <EmptyState icon={Layers} title="Loading materials..." />
        ) : activeLevel === null ? (
          <EmptyState
            icon={Layers}
            title={groupName ? `${groupName} has no level yet.` : "You are not in a training group yet."}
            hint="Materials are published for a level. They show up here once a coach gives you one."
          />
        ) : filteredMaterials.length === 0 ? (
          <EmptyState
            icon={Layers}
            title={`No materials for ${levelDisplayName} yet.`}
            hint="They show up here when a coach publishes them."
          />
        ) : (
          <>
            {/* Week Selector Pills */}
            {seasons.map(({ camp, materials }) => (
              <div
                key={String(camp)}
                className="px-4 py-2.5 border-b border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/50 flex items-center gap-2 overflow-x-auto text-[11px] font-mono no-scrollbar"
              >
                <span className="text-[10px] font-sans font-semibold text-gray-500 dark:text-gray-400 shrink-0 uppercase tracking-wider">
                  {seasons.length === 1 ? "Sessions" : camp ? COMMUNITY.season.name : COMMUNITY.season.previous}:
                </span>
                {materials.map((m) => {
                  const isSelected = selectedMaterial?.id === m.id;
                  return (
                    <Button
                      key={m.id}
                      onClick={() => setSelectedMaterialId(m.id)}
                      variant={isSelected ? "primaryBlue" : "outline"}
                      className={cn(
                        "h-auto rounded-md px-3 py-1.5 text-xs shrink-0 cursor-pointer",
                        isSelected
                          ? "font-bold"
                          : "border-gray-200 bg-white font-medium text-gray-700 hover:border-sky-400 hover:bg-white hover:text-gray-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-gray-300"
                      )}
                    >
                      Week {m.week}: {m.topic}
                    </Button>
                  );
                })}
              </div>
            ))}

            {/* Selected Topic Content */}
            {selectedMaterial && (
              <div className="p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill color="sky">
                        {selectedMaterial.group || levelDisplayName}
                      </StatusPill>
                      <span className="text-xs text-gray-500 dark:text-zinc-400 font-mono flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Week {selectedMaterial.week}
                      </span>
                    </div>

                    <h3 dir="auto" className="text-lg font-bold text-gray-900 dark:text-gray-100">
                      {selectedMaterial.topic}
                    </h3>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDetailsOpen((open) => !open)}
                    aria-expanded={detailsOpen}
                    aria-controls="learning-hub-details"
                    className="shrink-0 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-zinc-800 dark:hover:text-gray-200"
                  >
                    {detailsOpen ? "Hide details" : "Show details"}
                    <ChevronDown
                      className={cn("h-4 w-4 transition-transform", !detailsOpen && "-rotate-90")}
                    />
                  </Button>
                </div>

                {detailsOpen && (
                  <div id="learning-hub-details" className="space-y-5">
                    {selectedMaterial.description && (
                      <p
                        dir="auto"
                        className="max-w-3xl whitespace-pre-line break-words text-xs leading-relaxed text-gray-600 dark:text-gray-300 sm:text-sm"
                      >
                        {selectedMaterial.description}
                      </p>
                    )}

                    {/* Simplified Learning Resources (Slides & Video Recordings Only) */}
                    <div className="space-y-2 pt-1">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 font-mono">
                        Session Resources
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Lecture Slides */}
                        {selectedMaterial.slidesUrl ? (
                          <a
                            href={selectedMaterial.slidesUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="cf-nav-tab flex items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-amber-400 dark:hover:border-amber-700 cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <FileText className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-gray-900 dark:text-gray-100">
                                  Lecture Slides &amp; Handouts
                                </div>
                                <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                                  {siteOf(selectedMaterial.slidesUrl)}
                                </div>
                              </div>
                            </div>
                            <ExternalLink className="w-4 h-4 text-gray-500 dark:text-gray-400 shrink-0" />
                          </a>
                        ) : (
                          <div className="p-3.5 rounded-lg border border-dashed border-gray-300 dark:border-zinc-800 text-xs text-gray-500 dark:text-gray-400 flex items-center gap-3">
                            <FileText className="w-5 h-5 text-gray-500 dark:text-gray-400 shrink-0" />
                            <div>
                              <div className="font-medium text-gray-500 dark:text-gray-400">Lecture Slides</div>
                              <div className="text-[11px] text-gray-500 dark:text-gray-400">No slides uploaded for this week yet.</div>
                            </div>
                          </div>
                        )}

                        {/* Session Video Recording */}
                        {selectedMaterial.recordUrl ? (
                          <a
                            href={selectedMaterial.recordUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="cf-nav-tab flex items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-sky-400 dark:hover:border-sky-700 cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Video className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-gray-900 dark:text-gray-100">
                                  Session Video Recording
                                </div>
                                <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                                  {siteOf(selectedMaterial.recordUrl)}
                                </div>
                              </div>
                            </div>
                            <ExternalLink className="w-4 h-4 text-gray-500 dark:text-gray-400 shrink-0" />
                          </a>
                        ) : (
                          <div className="p-3.5 rounded-lg border border-dashed border-gray-300 dark:border-zinc-800 text-xs text-gray-500 dark:text-gray-400 flex items-center gap-3">
                            <Video className="w-5 h-5 text-gray-500 dark:text-gray-400 shrink-0" />
                            <div>
                              <div className="font-medium text-gray-500 dark:text-gray-400">Session Video Recording</div>
                              <div className="text-[11px] text-gray-500 dark:text-gray-400">No recording uploaded for this week yet.</div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
