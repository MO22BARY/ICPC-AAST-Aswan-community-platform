// src/components/master-plan/LearningHubCard.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  useLearningMaterials,
  MasterMaterialWeek,
} from "@/lib/learning-materials-store";
import {
  BookOpen,
  Video,
  FileText,
  ExternalLink,
  Layers,
  GraduationCap,
  Calendar,
} from "lucide-react";

export interface LearningHubCardProps {
  currentLevel?: number; // e.g. 0, 0.5, 1
  groupName?: string; // e.g. "Beginners (Level 0)"
  showLevelSelector?: boolean; // false by default (trainee view shows only current level)
}

export function LearningHubCard({
  currentLevel = 0,
  groupName,
  showLevelSelector = false,
}: LearningHubCardProps) {
  const { materials } = useLearningMaterials();

  // If level selector is enabled (e.g. for admin preview), allow switching; otherwise lock to currentLevel
  const [selectedLevel, setSelectedLevel] = useState<number | "all">(currentLevel);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>("");

  // Determine active level filter
  const activeLevel = showLevelSelector ? selectedLevel : currentLevel;

  // Filter materials strictly for the current level (unless admin explicitly switched to "all")
  const filteredMaterials = useMemo(() => {
    if (activeLevel === "all") return materials;
    return materials.filter((m) => m.level === activeLevel);
  }, [materials, activeLevel]);

  // Selected topic within the filtered materials
  const selectedMaterial: MasterMaterialWeek | undefined = useMemo(() => {
    if (selectedMaterialId) {
      const match = filteredMaterials.find((m) => m.id === selectedMaterialId);
      if (match) return match;
    }
    return filteredMaterials[0];
  }, [filteredMaterials, selectedMaterialId]);

  // Level display name
  const levelDisplayName = useMemo(() => {
    if (groupName) return groupName;
    if (activeLevel === 0) return "Beginners (Level 0)";
    if (activeLevel === 0.5) return "Level 0.5 (Accelerated)";
    if (activeLevel === 1) return "Intermediate (Level 1)";
    return `Level ${activeLevel}`;
  }, [groupName, activeLevel]);

  return (
    <div className="space-y-4 font-sans">
      <div className="rounded-lg border border-gray-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        {/* Header */}
        <div className="bg-[#f0f0f0] dark:bg-zinc-800/80 px-4 py-3 border-b border-gray-300 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-600 dark:text-sky-400" />
            <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">
              Learning Hub &amp; Weekly Materials
            </h3>
          </div>
          
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono font-semibold text-[11px] bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-blue-800">
              <GraduationCap className="w-3.5 h-3.5" />
              {levelDisplayName}
            </span>
            <span className="text-gray-500 font-mono text-[11px]">
              {filteredMaterials.length} {filteredMaterials.length === 1 ? "Week" : "Weeks"}
            </span>
          </div>
        </div>

        {/* Optional Admin Level Selector (shown only if showLevelSelector is true) */}
        {showLevelSelector && (
          <div className="px-4 py-2.5 bg-gray-50 dark:bg-zinc-950 border-b border-gray-200 dark:border-zinc-800 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] font-semibold text-gray-500 mr-1">Switch Level:</span>
            <button
              onClick={() => {
                setSelectedLevel(0);
                setSelectedMaterialId("");
              }}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                selectedLevel === 0
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700 hover:border-blue-500"
              }`}
            >
              Level 0 (Beginners)
            </button>
            <button
              onClick={() => {
                setSelectedLevel(0.5);
                setSelectedMaterialId("");
              }}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                selectedLevel === 0.5
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700 hover:border-blue-500"
              }`}
            >
              Level 0.5 (Accelerated)
            </button>
            <button
              onClick={() => {
                setSelectedLevel(1);
                setSelectedMaterialId("");
              }}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                selectedLevel === 1
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700 hover:border-blue-500"
              }`}
            >
              Level 1 (Intermediate)
            </button>
          </div>
        )}

        {filteredMaterials.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500 space-y-2">
            <Layers className="w-8 h-8 text-gray-400 mx-auto opacity-50" />
            <p className="font-medium">No materials available for {levelDisplayName}.</p>
            <p className="text-[11px] text-gray-400">
              Your instructor will publish the weekly handouts and recordings soon.
            </p>
          </div>
        ) : (
          <>
            {/* Week Selector Pills */}
            <div className="px-4 py-2.5 border-b border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/50 flex items-center gap-2 overflow-x-auto text-[11px] font-mono no-scrollbar">
              <span className="text-[11px] font-sans font-semibold text-gray-400 shrink-0 uppercase tracking-wider text-[10px]">
                Sessions:
              </span>
              {filteredMaterials.map((m) => {
                const isSelected = selectedMaterial?.id === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => setSelectedMaterialId(m.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium shrink-0 cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-blue-600 text-white font-bold shadow-2xs"
                        : "bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-zinc-700 hover:border-blue-400 dark:hover:border-zinc-600"
                    }`}
                  >
                    Week {m.week}: {m.topic}
                  </button>
                );
              })}
            </div>

            {/* Selected Topic Content */}
            {selectedMaterial && (
              <div className="p-5 space-y-5">
                {/* Topic Title & Description */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded text-[10px] font-mono font-bold">
                      {selectedMaterial.group || levelDisplayName}
                    </span>
                    <span className="text-xs text-gray-500 font-mono flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Week {selectedMaterial.week}
                    </span>
                  </div>

                  <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                    {selectedMaterial.topic}
                  </h4>

                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed max-w-3xl">
                    {selectedMaterial.description}
                  </p>
                </div>

                {/* Simplified Learning Resources (Slides & Video Recordings Only) */}
                <div className="space-y-2 pt-1">
                  <h5 className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 font-mono">
                    Session Resources
                  </h5>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Lecture Slides */}
                    {selectedMaterial.slidesUrl ? (
                      <a
                        href={selectedMaterial.slidesUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 hover:border-amber-400 hover:shadow-xs transition-[color,background-color,border-color,box-shadow,transform] group cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-gray-900 dark:text-gray-100 group-hover:text-amber-600 dark:group-hover:text-amber-400">
                              Lecture Slides &amp; Handouts
                            </div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                              Google Slides presentation &amp; examples
                            </div>
                          </div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-amber-500 shrink-0 ml-2" />
                      </a>
                    ) : (
                      <div className="p-3.5 rounded-lg border border-dashed border-gray-300 dark:border-zinc-800 text-xs text-gray-400 flex items-center gap-3">
                        <FileText className="w-5 h-5 text-gray-400 shrink-0" />
                        <div>
                          <div className="font-medium text-gray-500">Lecture Slides</div>
                          <div className="text-[11px] text-gray-400">No slides uploaded for this week yet.</div>
                        </div>
                      </div>
                    )}

                    {/* Session Video Recording */}
                    {selectedMaterial.recordUrl ? (
                      <a
                        href={selectedMaterial.recordUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between p-3.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 hover:border-red-400 hover:shadow-xs transition-[color,background-color,border-color,box-shadow,transform] group cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-md bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300 shrink-0">
                            <Video className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-gray-900 dark:text-gray-100 group-hover:text-red-600 dark:group-hover:text-red-400">
                              Session Video Recording
                            </div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                              Full coaching walkthrough &amp; explanations
                            </div>
                          </div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-red-500 shrink-0 ml-2" />
                      </a>
                    ) : (
                      <div className="p-3.5 rounded-lg border border-dashed border-gray-300 dark:border-zinc-800 text-xs text-gray-400 flex items-center gap-3">
                        <Video className="w-5 h-5 text-gray-400 shrink-0" />
                        <div>
                          <div className="font-medium text-gray-500">Session Video Recording</div>
                          <div className="text-[11px] text-gray-400">No recording uploaded for this week yet.</div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
