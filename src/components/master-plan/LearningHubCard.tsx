// src/components/master-plan/LearningHubCard.tsx
"use client";

import React, { useState } from "react";
import {
  useLearningMaterials,
  MasterMaterialWeek,
} from "@/lib/learning-materials-store";
import {
  BookOpen,
  Video,
  FileText,
  Lightbulb,
  ExternalLink,
  Code2,
  Sparkles,
  Layers,
  CheckCircle2,
  HelpCircle,
  Check,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function LearningHubCard() {
  const { materials, isLoaded } = useLearningMaterials();

  const [selectedMaterialId, setSelectedMaterialId] = useState<string>("");
  const [selectedLevel, setSelectedLevel] = useState<number | "all">("all");

  // MCQ state
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [isSubmittingMcq, setIsSubmittingMcq] = useState(false);
  const [mcqFeedback, setMcqFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const filteredMaterials = materials.filter((m) => {
    if (selectedLevel === "all") return true;
    return m.level === selectedLevel;
  });

  const material: MasterMaterialWeek =
    materials.find((m) => m.id === selectedMaterialId) ||
    filteredMaterials[0] ||
    materials[0];

  const handleSelectTopic = (id: string) => {
    setSelectedMaterialId(id);
    setSelectedOption("");
    setMcqFeedback(null);
  };

  const handleCheckInSubmit = async () => {
    if (!selectedOption || !material) return;
    setIsSubmittingMcq(true);
    setMcqFeedback(null);

    try {
      const res = await fetch("/api/material", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialId: material.id,
          selectedOption,
          fallbackMaterial: material,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMcqFeedback({
          success: false,
          message: data.error || "Failed to submit check-in.",
        });
      } else {
        setMcqFeedback({
          success: data.isCorrect,
          message: data.message,
        });
      }
    } catch (err: any) {
      setMcqFeedback({
        success: false,
        message: err.message || "Network error submitting check-in.",
      });
    } finally {
      setIsSubmittingMcq(false);
    }
  };

  if (!material) {
    return (
      <div className="rounded-lg border border-gray-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-xs text-gray-500">
        No learning materials found.
      </div>
    );
  }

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
          <div className="flex items-center gap-1.5 text-xs text-gray-500 font-mono">
            <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
            <span>{materials.length} Topics Available</span>
          </div>
        </div>

        {/* Level Filters */}
        <div className="px-4 py-2.5 bg-gray-50 dark:bg-zinc-950 border-b border-gray-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-gray-500 mr-1">Level:</span>
            <button
              onClick={() => setSelectedLevel("all")}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                selectedLevel === "all"
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700 hover:border-blue-500"
              }`}
            >
              All Levels
            </button>
            <button
              onClick={() => setSelectedLevel(0)}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                selectedLevel === 0
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700 hover:border-blue-500"
              }`}
            >
              Level 0 (Beginners)
            </button>
            <button
              onClick={() => setSelectedLevel(0.5)}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                selectedLevel === 0.5
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700 hover:border-blue-500"
              }`}
            >
              Level 0.5 (Accelerated)
            </button>
            <button
              onClick={() => setSelectedLevel(1)}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                selectedLevel === 1
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700 hover:border-blue-500"
              }`}
            >
              Level 1 (Intermediate)
            </button>
          </div>
        </div>

        {/* Weekly Topic Selector Pills */}
        <div className="px-4 py-2 border-b border-gray-200 dark:border-zinc-800 flex items-center gap-1.5 overflow-x-auto text-[11px] font-mono no-scrollbar">
          {filteredMaterials.map((m) => {
            const isSelected = m.id === material.id;
            return (
              <button
                key={m.id}
                onClick={() => handleSelectTopic(m.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium shrink-0 cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-blue-600 text-white font-bold shadow-2xs"
                    : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                }`}
              >
                Week {m.week}: {m.topic}
              </button>
            );
          })}
        </div>

        {/* Selected Topic Content */}
        <div className="p-4 sm:p-5 space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded text-[10px] font-mono font-bold">
                {material.group}
              </span>
              <span className="text-xs text-gray-500 font-mono">
                Week {material.week} Training
              </span>
              {material.xpReward && (
                <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded text-[10px] font-mono font-bold">
                  +{material.xpReward} XP Check-in
                </span>
              )}
            </div>
            <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100">
              {material.topic}
            </h4>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 mt-1.5 leading-relaxed">
              {material.description}
            </p>
          </div>

          {/* Quick Access Study Resources */}
          <div className="space-y-2">
            <h5 className="text-xs font-bold uppercase tracking-wider text-gray-500 font-mono">
              Learning Resources
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {material.slidesUrl ? (
                <a
                  href={material.slidesUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between p-3 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 hover:border-amber-400 transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-gray-900 dark:text-gray-100 group-hover:text-amber-600 dark:group-hover:text-amber-400">
                        Lecture Slides &amp; Handouts
                      </div>
                      <div className="text-[11px] text-gray-500">
                        Official Google Slides presentation
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-amber-500 shrink-0" />
                </a>
              ) : (
                <div className="p-3 rounded-lg border border-dashed border-gray-300 dark:border-zinc-800 text-xs text-gray-400 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-gray-400" />
                  <span>No lecture slides linked for this week yet.</span>
                </div>
              )}

              {material.recordUrl ? (
                <a
                  href={material.recordUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between p-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 hover:border-red-400 transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300">
                      <Video className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-gray-900 dark:text-gray-100 group-hover:text-red-600 dark:group-hover:text-red-400">
                        Session Video Recording
                      </div>
                      <div className="text-[11px] text-gray-500">
                        Full coaching walkthrough &amp; explanations
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-red-500 shrink-0" />
                </a>
              ) : (
                <div className="p-3 rounded-lg border border-dashed border-gray-300 dark:border-zinc-800 text-xs text-gray-400 flex items-center gap-2">
                  <Video className="w-4 h-4 text-gray-400" />
                  <span>No video recording uploaded for this week yet.</span>
                </div>
              )}
            </div>
          </div>

          {/* Pro Tips Section */}
          {material.tips && material.tips.length > 0 && (
            <div className="rounded-lg border border-gray-200 dark:border-zinc-800 bg-gray-50/70 dark:bg-zinc-950/60 p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-gray-100">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                <span>Key Algorithmic Concepts &amp; Implementation Tips</span>
              </div>
              <div className="space-y-3">
                {material.tips.map((tip, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <p className="text-xs font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                      <Code2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                      <span>{tip.title}</span>
                    </p>
                    {tip.codeSnippet && (
                      <pre className="p-3 bg-white dark:bg-zinc-900 rounded-md border border-gray-200 dark:border-zinc-800 font-mono text-[11px] text-gray-800 dark:text-gray-200 overflow-x-auto leading-relaxed">
                        {tip.codeSnippet}
                      </pre>
                    )}
                    {tip.notes && (
                      <p className="text-[11px] text-gray-600 dark:text-gray-400 pl-4 border-l-2 border-blue-400 dark:border-sky-500">
                        {tip.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Interactive Weekly Check-in MCQ & XP */}
          {material.mcqQuestion && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/20 p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Weekly Check-in Challenge (+{material.xpReward || 15} XP)</span>
                </div>
                <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-900/40 px-2 py-0.5 rounded">
                  Verify Comprehension
                </span>
              </div>

              <p className="text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-200">
                {material.mcqQuestion}
              </p>

              {/* Options */}
              <div className="space-y-2">
                {material.mcqOptions?.map((opt, idx) => (
                  <label
                    key={idx}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                      selectedOption === opt
                        ? "bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-900 dark:text-blue-100 font-semibold"
                        : "bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800 text-gray-700 dark:text-gray-300 hover:border-gray-400"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`mcq_${material.id}`}
                      value={opt}
                      checked={selectedOption === opt}
                      onChange={() => setSelectedOption(opt)}
                      className="mt-0.5 accent-blue-600"
                    />
                    <span className="leading-snug">{opt}</span>
                  </label>
                ))}
              </div>

              {/* Feedback Alert */}
              {mcqFeedback && (
                <div
                  className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                    mcqFeedback.success
                      ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-800 dark:text-emerald-200"
                      : "bg-red-50 dark:bg-red-950/60 border-red-300 text-red-800 dark:text-red-200"
                  }`}
                >
                  {mcqFeedback.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                  <span>{mcqFeedback.message}</span>
                </div>
              )}

              {/* Submit Button */}
              <div className="flex items-center justify-end">
                <Button
                  onClick={handleCheckInSubmit}
                  disabled={!selectedOption || isSubmittingMcq}
                  size="sm"
                  className="text-xs h-8 cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5"
                >
                  {isSubmittingMcq ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Checking...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Verify &amp; Claim +{material.xpReward || 15} XP</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
