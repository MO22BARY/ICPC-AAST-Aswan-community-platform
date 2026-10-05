// src/components/master-plan/LearningHubCard.tsx
"use client";

import React, { useState } from "react";
import {
  INITIAL_MASTER_MATERIALS,
  MasterMaterialWeek,
} from "@/lib/master-plan-data";
import {
  BookOpen,
  Video,
  FileText,
  Lightbulb,
  CheckCircle2,
  AlertCircle,
  Zap,
  ExternalLink,
  Code2,
} from "lucide-react";

interface LearningHubCardProps {
  onCheckInComplete?: (materialId: string, xpAmount: number) => void;
  checkedMaterialIds?: string[];
}

export function LearningHubCard({
  onCheckInComplete,
  checkedMaterialIds = [],
}: LearningHubCardProps) {
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(
    INITIAL_MASTER_MATERIALS[0]?.id || "mat_l0_w1"
  );
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<"none" | "correct" | "incorrect">("none");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedIds, setCompletedIds] = useState<string[]>(checkedMaterialIds);

  const material =
    INITIAL_MASTER_MATERIALS.find((m) => m.id === selectedMaterialId) ||
    INITIAL_MASTER_MATERIALS[0];

  const isAlreadyCompleted = completedIds.includes(material.id);

  const handleSelectMaterial = (id: string) => {
    setSelectedMaterialId(id);
    setSelectedOption(null);
    setFeedback("none");
    setStatusMessage(null);
  };

  const handleSubmitCheckIn = async () => {
    if (!selectedOption || isSubmitting) return;

    setIsSubmitting(true);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/material", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialId: material.id,
          selectedOption,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (data.isCorrect) {
        setFeedback("correct");
        setStatusMessage(data.message || `Check-in passed! +${material.xpReward} XP awarded.`);
        if (!completedIds.includes(material.id)) {
          setCompletedIds((prev) => [...prev, material.id]);
          onCheckInComplete?.(material.id, material.xpReward);
        }
      } else {
        setFeedback("incorrect");
        setStatusMessage(data.error || "Incorrect option. Review the tips and try again!");
      }
    } catch {
      // Local fallback
      if (selectedOption === material.mcqAnswer) {
        setFeedback("correct");
        setStatusMessage(`Check-in passed! +${material.xpReward} XP awarded.`);
        if (!completedIds.includes(material.id)) {
          setCompletedIds((prev) => [...prev, material.id]);
          onCheckInComplete?.(material.id, material.xpReward);
        }
      } else {
        setFeedback("incorrect");
        setStatusMessage("Incorrect option. Review the tips and try again!");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 font-sans">
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        {/* Header */}
        <div className="bg-[#f0f0f0] dark:bg-zinc-800 px-4 py-3 border-b border-gray-300 dark:border-zinc-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-600 dark:text-sky-400" />
            <h3 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-gray-100">
              Learning Hub &amp; Weekly Materials (مركز التعلم)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-blue-600 dark:text-sky-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20 text-xs font-mono">
              +{material.xpReward} XP Check-in
            </span>
          </div>
        </div>

        {/* Material Week Selector Pills */}
        <div className="px-4 py-2 bg-gray-50 dark:bg-zinc-950 border-b border-gray-200 dark:border-zinc-800 flex items-center gap-2 overflow-x-auto text-[11px] font-mono">
          <span className="text-gray-400 text-[10px] shrink-0">Select Week:</span>
          {INITIAL_MASTER_MATERIALS.map((m) => {
            const isCompleted = completedIds.includes(m.id);
            const isSelected = m.id === material.id;
            return (
              <button
                key={m.id}
                onClick={() => handleSelectMaterial(m.id)}
                className={`px-2.5 py-1 rounded text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-blue-600 text-white"
                    : "bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700 hover:border-blue-500"
                }`}
              >
                Level {m.level} • W{m.week} {isCompleted && "✓"}
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 space-y-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded text-[10px] font-mono font-bold">
                {material.group}
              </span>
              <span className="text-[11px] text-gray-500">
                Week {material.week} Mastery
              </span>
            </div>
            <h4 className="text-base font-bold text-gray-900 dark:text-gray-100">
              {material.topic}
            </h4>
            <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 leading-relaxed">
              {material.description}
            </p>
          </div>

          {/* Links for Slides & Recording */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {material.slidesUrl && (
              <a
                href={material.slidesUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded text-xs font-medium hover:border-amber-400 transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-amber-600" />
                <span>Lecture Slides (Google Slides)</span>
                <ExternalLink className="w-3 h-3 text-amber-500" />
              </a>
            )}
            {material.recordUrl && (
              <a
                href={material.recordUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200 rounded text-xs font-medium hover:border-red-400 transition-colors"
              >
                <Video className="w-3.5 h-3.5 text-red-600" />
                <span>Session Video Recording</span>
                <ExternalLink className="w-3 h-3 text-red-500" />
              </a>
            )}
          </div>

          {/* Tips Section */}
          {material.tips && material.tips.length > 0 && (
            <div className="rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/50 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800 dark:text-gray-200">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                <span>Pro Tips &amp; Best Practices</span>
              </div>
              <div className="space-y-2">
                {material.tips.map((tip, idx) => (
                  <div key={idx} className="text-xs space-y-1">
                    <p className="font-semibold text-gray-700 dark:text-gray-300">
                      • {tip.title}
                    </p>
                    {tip.codeSnippet && (
                      <pre className="p-2 bg-white dark:bg-zinc-900 rounded border border-gray-200 dark:border-zinc-800 font-mono text-[11px] text-gray-800 dark:text-gray-200 overflow-x-auto">
                        {tip.codeSnippet}
                      </pre>
                    )}
                    {tip.notes && (
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 pl-3">
                        {tip.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MCQ Check-In Verification */}
          <div className="pt-2 border-t border-gray-200 dark:border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                Weekly Mastery Check-In (سؤال التحقق للأسبوع)
              </span>
              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                +{material.xpReward} XP
              </span>
            </div>
            <p className="text-xs font-medium text-gray-900 dark:text-gray-100">
              {material.mcqQuestion}
            </p>

            <div className="space-y-2 pt-1">
              {material.mcqOptions.map((opt, idx) => {
                const isSelected = selectedOption === opt;
                let optClass =
                  "border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-blue-500";
                if (isSelected) {
                  optClass =
                    "border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 text-blue-900 dark:text-sky-300 font-semibold";
                }
                if (feedback === "correct" && opt === material.mcqAnswer) {
                  optClass =
                    "border-green-600 bg-green-50/60 dark:bg-green-950/40 text-green-900 dark:text-green-300 font-semibold";
                }

                return (
                  <div
                    key={idx}
                    onClick={() => {
                      if (!isAlreadyCompleted && feedback !== "correct") {
                        setSelectedOption(opt);
                      }
                    }}
                    className={`p-2.5 rounded border text-xs cursor-pointer transition-colors flex items-start gap-2 ${optClass}`}
                  >
                    <span className="font-mono font-bold text-gray-400 mt-0.5">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span className="flex-1 leading-normal">{opt}</span>
                  </div>
                );
              })}
            </div>

            {/* Status Feedback */}
            {statusMessage && (
              <div
                className={`p-3 rounded text-xs flex items-start gap-2 ${
                  feedback === "correct"
                    ? "bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                    : "bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-900 dark:text-red-200"
                }`}
              >
                {feedback === "correct" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Already Completed Message */}
            {isAlreadyCompleted && feedback === "none" && (
              <div className="p-2.5 bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>You have verified mastery for this topic and claimed your XP.</span>
                </div>
                <span className="font-mono text-[11px] font-bold">Verified</span>
              </div>
            )}

            {/* Submit Action */}
            <div className="pt-2 flex items-center justify-between">
              <span className="text-[11px] text-gray-500">
                Answer correctly to earn +{material.xpReward} XP.
              </span>
              <button
                onClick={handleSubmitCheckIn}
                disabled={!selectedOption || isAlreadyCompleted || feedback === "correct" || isSubmitting}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded font-bold text-xs transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                <span>{isSubmitting ? "Checking..." : "Submit Check-In »"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
