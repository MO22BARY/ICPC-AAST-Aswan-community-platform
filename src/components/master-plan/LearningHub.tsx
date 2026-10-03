// src/components/master-plan/LearningHub.tsx
"use client";

import React, { useState } from "react";
import {
  MasterMaterialWeek,
  INITIAL_MASTER_MATERIALS,
} from "@/lib/master-plan-data";
import {
  BookOpen,
  Presentation,
  Video,
  Lightbulb,
  CheckCircle2,
  HelpCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Check,
  Zap,
} from "lucide-react";

interface LearningHubProps {
  onClaimMaterialXp?: (materialId: string, xpAmount: number, topic: string) => void;
  claimedMaterialIds?: string[];
}

export function LearningHub({
  onClaimMaterialXp,
  claimedMaterialIds = [],
}: LearningHubProps) {
  const [activeGroup, setActiveGroup] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [mcqFeedback, setMcqFeedback] = useState<Record<string, "correct" | "incorrect">>({});
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({
    mat_l0_w1: true,
  });

  const groupMaterials = INITIAL_MASTER_MATERIALS.filter(
    (m) => m.level === activeGroup
  );

  const toggleWeekExpand = (id: string) => {
    setExpandedWeeks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelectOption = (matId: string, opt: string) => {
    if (claimedMaterialIds.includes(matId)) return;
    setSelectedAnswers((prev) => ({ ...prev, [matId]: opt }));
  };

  const handleVerifyMcq = (material: MasterMaterialWeek) => {
    const selected = selectedAnswers[material.id];
    if (!selected) return;

    if (selected === material.mcqAnswer) {
      setMcqFeedback((prev) => ({ ...prev, [material.id]: "correct" }));
      if (!claimedMaterialIds.includes(material.id)) {
        onClaimMaterialXp?.(material.id, material.xpReward, material.topic);
      }
    } else {
      setMcqFeedback((prev) => ({ ...prev, [material.id]: "incorrect" }));
    }
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Learning Hub Header Box */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 dark:border-zinc-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-600" />
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                قسم المادة العلمية — Learning Hub
              </h3>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Weekly curated training materials: Beginners (Level 0), Level 0.5 (Accelerated), and Intermediate (Level 1). Slides, records, tips, and check-in questions (+15 XP).
            </p>
          </div>

          {/* Group Switcher Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-gray-100 dark:bg-zinc-800 rounded font-mono text-xs">
            {[
              { groupIndex: 0, label: "Beginners (Level 0)" },
              { groupIndex: 0.5, label: "Level 0.5 (Accelerated)" },
              { groupIndex: 1, label: "Intermediate (Level 1)" },
            ].map((grp) => (
              <button
                key={grp.groupIndex}
                onClick={() => setActiveGroup(grp.groupIndex)}
                className={`px-3 py-1.5 rounded font-bold cursor-pointer transition-colors ${
                  activeGroup === grp.groupIndex
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-sky-300"
                }`}
              >
                {grp.label}
              </button>
            ))}
          </div>
        </div>

        {/* Weekly Content Items */}
        <div className="space-y-3 pt-1">
          {groupMaterials.map((mat) => {
            const isExpanded = expandedWeeks[mat.id] ?? false;
            const isClaimed = claimedMaterialIds.includes(mat.id);
            const feedback = mcqFeedback[mat.id];

            return (
              <div
                key={mat.id}
                className="rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 overflow-hidden shadow-xs"
              >
                {/* Accordion Bar */}
                <div
                  onClick={() => toggleWeekExpand(mat.id)}
                  className="p-3 bg-white dark:bg-zinc-900 flex items-center justify-between cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-850 transition-colors border-b border-gray-200 dark:border-zinc-800"
                >
                  <div className="flex items-center gap-3">
                    <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-mono text-[11px] font-bold">
                      Week {mat.week}
                    </span>
                    <h4 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-gray-100">
                      {mat.topic}
                    </h4>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    {isClaimed ? (
                      <span className="text-green-600 dark:text-green-400 font-bold font-mono text-[11px] flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>Completed (+15 XP)</span>
                      </span>
                    ) : (
                      <span className="text-gray-400 font-mono text-[11px]">
                        +15 XP on Check-in
                      </span>
                    )}
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-gray-400" />
                    )}
                  </div>
                </div>

                {/* Expanded Content */}
                {isExpanded && (
                  <div className="p-4 space-y-4 text-xs">
                    <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                      {mat.description}
                    </p>

                    {/* Resources: Slides & Record Buttons */}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <a
                        href={mat.slidesUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-sky-300 rounded font-semibold text-xs flex items-center gap-1.5 hover:bg-blue-100 transition-colors"
                      >
                        <Presentation className="w-3.5 h-3.5" />
                        <span>Presentation Slides ↗</span>
                      </a>

                      <a
                        href={mat.recordUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 rounded font-semibold text-xs flex items-center gap-1.5 hover:bg-red-100 transition-colors"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>Session Recording ↗</span>
                      </a>
                    </div>

                    {/* Tips & Tricks (الخلاصة والأكواد الجاهزة) */}
                    <div className="rounded border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-3 space-y-2">
                      <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                        <Lightbulb className="w-4 h-4 text-amber-600" />
                        <span>Tips & Tricks (الخلاصة البرمجية والأكواد)</span>
                      </div>
                      {mat.tips.map((t, i) => (
                        <div key={i} className="space-y-1 text-[11px] pt-1 border-t border-amber-200/60 dark:border-amber-900/40 first:border-none first:pt-0">
                          <div className="font-semibold text-gray-800 dark:text-gray-200">
                            • {t.title}
                          </div>
                          {t.codeSnippet && (
                            <pre className="p-2 bg-white dark:bg-zinc-950 border border-amber-200 dark:border-zinc-800 rounded font-mono text-[11px] text-gray-900 dark:text-gray-100 overflow-x-auto whitespace-pre">
                              {t.codeSnippet}
                            </pre>
                          )}
                          <p className="text-gray-600 dark:text-gray-400">
                            {t.notes}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Check-in Question (سؤال التحقق من المذاكرة) */}
                    <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3.5 space-y-3">
                      <div className="flex items-center justify-between border-b border-gray-200 dark:border-zinc-800 pb-2">
                        <div className="flex items-center gap-1.5 font-bold text-gray-800 dark:text-gray-200">
                          <HelpCircle className="w-4 h-4 text-blue-600" />
                          <span>Check-in Question (سؤال التحقق من الفهم)</span>
                        </div>
                        <span className="font-mono text-green-600 text-[11px] font-bold">
                          +{mat.xpReward} XP
                        </span>
                      </div>

                      <p className="font-medium text-gray-800 dark:text-gray-200">
                        {mat.mcqQuestion}
                      </p>

                      <div className="space-y-1.5">
                        {mat.mcqOptions.map((opt, optIdx) => {
                          const isSelected = selectedAnswers[mat.id] === opt;
                          return (
                            <div
                              key={optIdx}
                              onClick={() => handleSelectOption(mat.id, opt)}
                              className={`p-2.5 rounded border text-xs cursor-pointer transition-colors flex items-start gap-2 ${
                                isSelected
                                  ? "border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 text-blue-900 dark:text-sky-300 font-semibold"
                                  : "border-gray-200 dark:border-zinc-800 hover:border-gray-300 bg-gray-50/40 dark:bg-zinc-950/40"
                              }`}
                            >
                              <span className="font-mono text-gray-400 font-bold">
                                {String.fromCharCode(65 + optIdx)}.
                              </span>
                              <span>{opt}</span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Feedback */}
                      {feedback === "correct" && (
                        <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>Correct! +15 XP added to your community profile.</span>
                        </div>
                      )}

                      {feedback === "incorrect" && (
                        <div className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 rounded text-red-800 dark:text-red-300 text-xs">
                          Incorrect answer. Please review the slides and notes to try again.
                        </div>
                      )}

                      {/* Action */}
                      <div className="pt-1 flex items-center justify-between">
                        <span className="text-[10px] text-gray-400">
                          {isClaimed
                            ? "✓ Verified & XP claimed"
                            : "Answer correctly to claim material XP"}
                        </span>
                        <button
                          onClick={() => handleVerifyMcq(mat)}
                          disabled={!selectedAnswers[mat.id] || isClaimed}
                          className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded font-bold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <Zap className="w-3.5 h-3.5 fill-current" />
                          <span>{isClaimed ? "Completed" : "Submit Answer & Claim +15 XP"}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
