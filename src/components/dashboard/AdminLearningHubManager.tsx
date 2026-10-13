// src/components/dashboard/AdminLearningHubManager.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  useLearningMaterials,
  MasterMaterialWeek,
} from "@/lib/learning-materials-store";
import { LearningHubCard } from "@/components/master-plan/LearningHubCard";
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  ExternalLink,
  Video,
  FileText,
  Lightbulb,
  Code2,
  CheckCircle2,
  RotateCcw,
  Search,
  Eye,
  Layers,
  Sparkles,
  HelpCircle,
  X,
  Save,
  Check,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface TopicFormData {
  id?: string;
  level: number;
  week: number;
  group: string;
  topic: string;
  description: string;
  slidesUrl: string;
  recordUrl: string;
  tipTitle: string;
  tipCodeSnippet: string;
  tipNotes: string;
  mcqQuestion: string;
  mcqOptions: string[];
  mcqAnswer: string;
  xpReward: number;
}

const DEFAULT_FORM: TopicFormData = {
  level: 0,
  week: 1,
  group: "Beginners (Level 0)",
  topic: "",
  description: "",
  slidesUrl: "",
  recordUrl: "",
  tipTitle: "",
  tipCodeSnippet: "",
  tipNotes: "",
  mcqQuestion: "",
  mcqOptions: ["", "", "", ""],
  mcqAnswer: "",
  xpReward: 15,
};

export function AdminLearningHubManager() {
  const router = useRouter();
  const {
    materials,
    isLoaded,
    addMaterial,
    updateMaterial,
    deleteMaterial,
    resetMaterials,
  } = useLearningMaterials();

  const [selectedLevel, setSelectedLevel] = useState<number | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<TopicFormData>(DEFAULT_FORM);
  const [expandedTipId, setExpandedTipId] = useState<string | null>(null);

  // Level options
  const levelPresets = [
    { label: "Level 0 (Beginners)", value: 0, group: "Beginners (Level 0)" },
    { label: "Level 0.5 (Accelerated)", value: 0.5, group: "Level 0.5 (Accelerated)" },
    { label: "Level 1 (Intermediate)", value: 1, group: "Intermediate (Level 1)" },
  ];

  // Filtering
  const filteredMaterials = materials.filter((m) => {
    if (selectedLevel !== "all" && m.level !== selectedLevel) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTopic = m.topic.toLowerCase().includes(q);
      const matchDesc = m.description.toLowerCase().includes(q);
      const matchGroup = m.group.toLowerCase().includes(q);
      const matchWeek = `week ${m.week}`.includes(q);
      return matchTopic || matchDesc || matchGroup || matchWeek;
    }
    return true;
  });

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({
      ...DEFAULT_FORM,
      level: selectedLevel === "all" ? 0 : Number(selectedLevel),
      week:
        materials.filter(
          (m) => m.level === (selectedLevel === "all" ? 0 : Number(selectedLevel))
        ).length + 1,
    });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (m: MasterMaterialWeek) => {
    setEditingId(m.id);
    const firstTip = m.tips?.[0] || { title: "", codeSnippet: "", notes: "" };
    setFormData({
      id: m.id,
      level: m.level,
      week: m.week,
      group: m.group,
      topic: m.topic,
      description: m.description || "",
      slidesUrl: m.slidesUrl || "",
      recordUrl: m.recordUrl || "",
      tipTitle: firstTip.title || "",
      tipCodeSnippet: firstTip.codeSnippet || "",
      tipNotes: firstTip.notes || "",
      mcqQuestion: m.mcqQuestion || "",
      mcqOptions:
        m.mcqOptions && m.mcqOptions.length >= 4
          ? m.mcqOptions
          : [
              m.mcqOptions?.[0] || "",
              m.mcqOptions?.[1] || "",
              m.mcqOptions?.[2] || "",
              m.mcqOptions?.[3] || "",
            ],
      mcqAnswer: m.mcqAnswer || "",
      xpReward: m.xpReward || 15,
    });
    setIsFormOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.topic.trim()) {
      alert("Please provide a topic title.");
      return;
    }

    const tipsArray = formData.tipTitle.trim()
      ? [
          {
            title: formData.tipTitle.trim(),
            codeSnippet: formData.tipCodeSnippet.trim() || undefined,
            notes: formData.tipNotes.trim() || "",
          },
        ]
      : [];

    const cleanedOptions = formData.mcqOptions.map((o) => o.trim()).filter(Boolean);

    const payload: Omit<MasterMaterialWeek, "id"> = {
      group: formData.group || `Level ${formData.level}`,
      level: Number(formData.level),
      week: Number(formData.week),
      topic: formData.topic.trim(),
      description: formData.description.trim(),
      slidesUrl: formData.slidesUrl.trim(),
      recordUrl: formData.recordUrl.trim(),
      tips: tipsArray,
      mcqQuestion: formData.mcqQuestion.trim(),
      mcqOptions:
        cleanedOptions.length > 0
          ? cleanedOptions
          : ["Option A", "Option B", "Option C", "Option D"],
      mcqAnswer: formData.mcqAnswer.trim() || cleanedOptions[0] || "Option A",
      xpReward: Number(formData.xpReward) || 15,
    };

    if (editingId) {
      updateMaterial(editingId, payload);
      showFeedback(`Saved changes to Week ${formData.week}: "${formData.topic}"`);
    } else {
      addMaterial(payload);
      showFeedback(`Added new topic for Week ${formData.week}: "${formData.topic}"`);
    }

    router.refresh();
    setIsFormOpen(false);
  };

  const handleDelete = (m: MasterMaterialWeek) => {
    if (
      confirm(
        `Are you sure you want to delete Week ${m.week} (${m.topic})? This cannot be undone.`
      )
    ) {
      deleteMaterial(m.id);
      router.refresh();
      showFeedback(`Deleted Week ${m.week} topic.`);
    }
  };

  const handleReset = () => {
    if (
      confirm(
        "Reset all learning materials back to standard ICPC curriculum? Any custom additions will be reverted."
      )
    ) {
      resetMaterials();
      router.refresh();
      showFeedback("Learning Hub curriculum restored to default ICPC roadmap.");
    }
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Toast Feedback */}
      {feedback && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded-lg flex items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-200 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-semibold">{feedback}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {/* Control Card Header */}
      <div className="bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-800 rounded-lg p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-sky-400">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                  <span>Learning Hub &amp; Curriculum Manager</span>
                  <Badge variant="outline" className="text-[11px] font-mono">
                    {materials.length} Topics
                  </Badge>
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Easily access, organize, and edit weekly lecture slides, session recordings, code tips, and check-ins.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => setIsPreviewMode(!isPreviewMode)}
              variant={isPreviewMode ? "default" : "outline"}
              size="sm"
              className="text-xs h-8.5 gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isPreviewMode ? "Exit Preview" : "Preview Trainee View"}</span>
            </Button>

            <Button
              onClick={handleReset}
              variant="outline"
              size="sm"
              className="text-xs h-8.5 gap-1.5 cursor-pointer text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400"
              title="Reset to default ICPC curriculum"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset Defaults</span>
            </Button>

            <Button
              onClick={handleOpenAdd}
              size="sm"
              className="text-xs h-8.5 gap-1.5 cursor-pointer bg-blue-600 hover:bg-blue-700 text-white font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Topic / Week</span>
            </Button>
          </div>
        </div>

        {/* Level Filters & Search Toolbar */}
        {!isPreviewMode && (
          <div className="mt-4 pt-3.5 border-t border-gray-200 dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Level Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[11px] font-bold text-gray-500 mr-1 uppercase tracking-wider font-mono">
                Level:
              </span>
              <button
                onClick={() => setSelectedLevel("all")}
                className={`px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                  selectedLevel === "all"
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                }`}
              >
                All Levels ({materials.length})
              </button>
              <button
                onClick={() => setSelectedLevel(0)}
                className={`px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                  selectedLevel === 0
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                }`}
              >
                Level 0 Beginners ({materials.filter((m) => m.level === 0).length})
              </button>
              <button
                onClick={() => setSelectedLevel(0.5)}
                className={`px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                  selectedLevel === 0.5
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                }`}
              >
                Level 0.5 Accelerated ({materials.filter((m) => m.level === 0.5).length})
              </button>
              <button
                onClick={() => setSelectedLevel(1)}
                className={`px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                  selectedLevel === 1
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                }`}
              >
                Level 1 Intermediate ({materials.filter((m) => m.level === 1).length})
              </button>
            </div>

            {/* Keyword Search */}
            <div className="relative min-w-[200px] sm:min-w-[240px]">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search topic or concept..."
                className="w-full pl-8 pr-3 py-1.5 rounded-md text-xs bg-gray-50 dark:bg-zinc-950 border border-gray-300 dark:border-zinc-800 focus:outline-hidden focus:border-blue-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Trainee View Live Preview */}
      {isPreviewMode ? (
        <div className="space-y-2">
          <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 p-3 rounded-lg flex items-center justify-between text-xs text-blue-900 dark:text-blue-200">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>
                <strong>Live Trainee View:</strong> This is the exact interactive Learning Hub trainees see on their dashboard.
              </span>
            </div>
            <button
              onClick={() => setIsPreviewMode(false)}
              className="text-xs font-bold text-blue-700 dark:text-sky-400 hover:underline cursor-pointer"
            >
              Back to Edit Mode
            </button>
          </div>
          <LearningHubCard
            currentLevel={selectedLevel === "all" ? 0 : selectedLevel}
            showLevelSelector={true}
          />
        </div>
      ) : (
        /* Management Cards List */
        <div className="space-y-3">
          {filteredMaterials.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-800 rounded-lg p-8 text-center space-y-3">
              <div className="p-3 bg-gray-100 dark:bg-zinc-800 rounded-full w-12 h-12 mx-auto flex items-center justify-center text-gray-400">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-sm text-gray-800 dark:text-gray-200">
                No Learning Materials Found
              </h3>
              <p className="text-xs text-gray-500 max-w-md mx-auto">
                No materials match the selected level filter or search keyword. Add a new topic or reset to standard ICPC curriculum.
              </p>
              <Button
                onClick={handleOpenAdd}
                size="sm"
                className="text-xs gap-1.5 cursor-pointer bg-blue-600 text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Week Topic</span>
              </Button>
            </div>
          ) : (
            filteredMaterials.map((m) => {
              const hasTips = m.tips && m.tips.length > 0;
              const isTipExpanded = expandedTipId === m.id;

              return (
                <div
                  key={m.id}
                  className="bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-800 rounded-lg p-4 sm:p-5 shadow-xs hover:border-blue-400 dark:hover:border-zinc-700 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1 min-w-0">
                      {/* Top Badges */}
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded font-mono font-bold text-[11px] bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-sky-300">
                          {m.group}
                        </span>
                        <span className="px-2 py-0.5 rounded font-mono font-bold text-[11px] bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-zinc-700">
                          Week {m.week}
                        </span>
                        <span className="px-2 py-0.5 rounded font-mono font-bold text-[11px] bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                          +{m.xpReward || 15} XP Check-in
                        </span>
                      </div>

                      {/* Topic Title */}
                      <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 leading-snug">
                        {m.topic}
                      </h3>

                      {/* Description */}
                      <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                        {m.description}
                      </p>

                      {/* Resource Links Preview */}
                      <div className="flex flex-wrap items-center gap-2 pt-1.5">
                        {m.slidesUrl ? (
                          <a
                            href={m.slidesUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900 hover:border-amber-400 transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>Lecture Slides Link</span>
                            <ExternalLink className="w-3 h-3 text-amber-500" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-gray-400 font-mono italic">
                            No slides link
                          </span>
                        )}

                        {m.recordUrl ? (
                          <a
                            href={m.recordUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-900 hover:border-red-400 transition-colors cursor-pointer"
                          >
                            <Video className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                            <span>Session Recording Link</span>
                            <ExternalLink className="w-3 h-3 text-red-500" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-gray-400 font-mono italic">
                            No video link
                          </span>
                        )}

                        {hasTips && (
                          <button
                            onClick={() =>
                              setExpandedTipId(isTipExpanded ? null : m.id)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                          >
                            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                            <span>
                              {isTipExpanded ? "Hide Code Tips" : "View Code Tips & MCQ"}
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Expandable Pro Tips & MCQ Preview */}
                      {isTipExpanded && (
                        <div className="mt-3 p-3.5 bg-gray-50 dark:bg-zinc-950 rounded-lg border border-gray-200 dark:border-zinc-800 space-y-3 animate-in fade-in duration-150">
                          {/* Tips */}
                          {m.tips?.map((t, idx) => (
                            <div key={idx} className="space-y-1.5">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-gray-100">
                                <Code2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                                <span>{t.title}</span>
                              </div>
                              {t.codeSnippet && (
                                <pre className="p-2.5 bg-white dark:bg-zinc-900 rounded border border-gray-200 dark:border-zinc-800 font-mono text-[11px] text-gray-800 dark:text-gray-200 overflow-x-auto">
                                  {t.codeSnippet}
                                </pre>
                              )}
                              {t.notes && (
                                <p className="text-[11px] text-gray-600 dark:text-gray-400 pl-3 border-l-2 border-blue-400 dark:border-sky-500">
                                  {t.notes}
                                </p>
                              )}
                            </div>
                          ))}

                          {/* MCQ Check-in Preview */}
                          {m.mcqQuestion && (
                            <div className="pt-2 border-t border-gray-200 dark:border-zinc-800 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                <HelpCircle className="w-3.5 h-3.5" />
                                <span>MCQ Check-in Question:</span>
                              </div>
                              <p className="text-xs text-gray-800 dark:text-gray-200 font-medium">
                                {m.mcqQuestion}
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-mono">
                                {m.mcqOptions?.map((opt, oIdx) => {
                                  const isCorrect = opt.trim() === m.mcqAnswer?.trim();
                                  return (
                                    <div
                                      key={oIdx}
                                      className={`p-2 rounded border flex items-center gap-1.5 ${
                                        isCorrect
                                          ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-bold"
                                          : "bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800 text-gray-600 dark:text-gray-400"
                                      }`}
                                    >
                                      {isCorrect ? (
                                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                      ) : (
                                        <span className="w-3.5 h-3.5 inline-block text-gray-400 text-center">
                                          •
                                        </span>
                                      )}
                                      <span>{opt}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex sm:flex-col items-center gap-2 shrink-0">
                      <Button
                        onClick={() => handleOpenEdit(m)}
                        size="sm"
                        variant="outline"
                        className="text-xs h-8 gap-1.5 cursor-pointer hover:border-blue-500 hover:text-blue-600 dark:hover:text-sky-400"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                        <span>Edit</span>
                      </Button>

                      <Button
                        onClick={() => handleDelete(m)}
                        size="sm"
                        variant="ghost"
                        className="text-xs h-8 gap-1.5 cursor-pointer text-gray-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Simple, Easy Edit & Create Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-800 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-gray-50 dark:bg-zinc-800/80 border-b border-gray-200 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <h3 className="font-bold text-sm sm:text-base text-gray-900 dark:text-gray-100">
                  {editingId ? `Edit Week ${formData.week} Topic` : "Add New Learning Hub Week Topic"}
                </h3>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-sm p-1 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveForm} className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Level, Week & Group */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Training Level *
                  </label>
                  <select
                    value={formData.level}
                    onChange={(e) => {
                      const newLvl = Number(e.target.value);
                      const matchingPreset = levelPresets.find((p) => p.value === newLvl);
                      setFormData({
                        ...formData,
                        level: newLvl,
                        group: matchingPreset ? matchingPreset.group : formData.group,
                      });
                    }}
                    className="w-full p-2 rounded-md bg-gray-50 dark:bg-zinc-950 border border-gray-300 dark:border-zinc-800 font-medium"
                  >
                    <option value={0}>Level 0 (Beginners)</option>
                    <option value={0.5}>Level 0.5 (Accelerated)</option>
                    <option value={1}>Level 1 (Intermediate)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Week Number *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={52}
                    value={formData.week}
                    onChange={(e) =>
                      setFormData({ ...formData, week: Number(e.target.value) || 1 })
                    }
                    className="w-full p-2 rounded-md bg-gray-50 dark:bg-zinc-950 border border-gray-300 dark:border-zinc-800 font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Display Group Label
                  </label>
                  <input
                    type="text"
                    value={formData.group}
                    onChange={(e) =>
                      setFormData({ ...formData, group: e.target.value })
                    }
                    className="w-full p-2 rounded-md bg-gray-50 dark:bg-zinc-950 border border-gray-300 dark:border-zinc-800"
                    placeholder="e.g. Beginners (Level 0)"
                  />
                </div>
              </div>

              {/* Topic Title */}
              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Topic Title *
                </label>
                <input
                  type="text"
                  value={formData.topic}
                  onChange={(e) =>
                    setFormData({ ...formData, topic: e.target.value })
                  }
                  className="w-full p-2 rounded-md bg-gray-50 dark:bg-zinc-950 border border-gray-300 dark:border-zinc-800 text-sm font-semibold"
                  placeholder="e.g. C++ Basics, Fast I/O & Complexity"
                  required
                />
              </div>

              {/* Description */}
              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Topic Description &amp; Scope
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  className="w-full p-2 rounded-md bg-gray-50 dark:bg-zinc-950 border border-gray-300 dark:border-zinc-800"
                  placeholder="Brief summary of what trainees will learn this week..."
                />
              </div>

              {/* Resource Links */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-amber-500" />
                    <span>Lecture Slides URL (Google Slides / PDF)</span>
                  </label>
                  <input
                    type="url"
                    value={formData.slidesUrl}
                    onChange={(e) =>
                      setFormData({ ...formData, slidesUrl: e.target.value })
                    }
                    className="w-full p-2 rounded-md bg-gray-50 dark:bg-zinc-950 border border-gray-300 dark:border-zinc-800 font-mono text-[11px]"
                    placeholder="https://docs.google.com/presentation/..."
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-red-500" />
                    <span>Session Recording URL (YouTube / Drive)</span>
                  </label>
                  <input
                    type="url"
                    value={formData.recordUrl}
                    onChange={(e) =>
                      setFormData({ ...formData, recordUrl: e.target.value })
                    }
                    className="w-full p-2 rounded-md bg-gray-50 dark:bg-zinc-950 border border-gray-300 dark:border-zinc-800 font-mono text-[11px]"
                    placeholder="https://www.youtube.com/watch?v=..."
                  />
                </div>
              </div>

              {/* Pro Tip & Code Snippet */}
              <div className="p-3.5 rounded-lg border border-gray-200 dark:border-zinc-800 bg-gray-50/70 dark:bg-zinc-950/60 space-y-3">
                <div className="flex items-center gap-1.5 font-bold text-gray-800 dark:text-gray-200">
                  <Lightbulb className="w-4 h-4 text-amber-500" />
                  <span>Pro Tip &amp; Implementation Code (Optional)</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Tip Title
                  </label>
                  <input
                    type="text"
                    value={formData.tipTitle}
                    onChange={(e) =>
                      setFormData({ ...formData, tipTitle: e.target.value })
                    }
                    className="w-full p-1.5 rounded-md bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-800 text-xs"
                    placeholder="e.g. Fast I/O in competitive programming"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    C++ Code Snippet
                  </label>
                  <textarea
                    rows={3}
                    value={formData.tipCodeSnippet}
                    onChange={(e) =>
                      setFormData({ ...formData, tipCodeSnippet: e.target.value })
                    }
                    className="w-full p-2 rounded-md bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-800 font-mono text-[11px] leading-relaxed"
                    placeholder="ios_base::sync_with_stdio(false);\ncin.tie(NULL);"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Explanation / Warning Notes
                  </label>
                  <input
                    type="text"
                    value={formData.tipNotes}
                    onChange={(e) =>
                      setFormData({ ...formData, tipNotes: e.target.value })
                    }
                    className="w-full p-1.5 rounded-md bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-800 text-xs"
                    placeholder="e.g. endl flushes buffer every time causing TLE with large output."
                  />
                </div>
              </div>

              {/* Weekly MCQ Check-in & XP */}
              <div className="p-3.5 rounded-lg border border-gray-200 dark:border-zinc-800 bg-gray-50/70 dark:bg-zinc-950/60 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-gray-800 dark:text-gray-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Weekly MCQ Check-in &amp; XP Verification</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-gray-500 font-mono">XP Reward:</span>
                    <input
                      type="number"
                      min={5}
                      max={50}
                      value={formData.xpReward}
                      onChange={(e) =>
                        setFormData({ ...formData, xpReward: Number(e.target.value) || 15 })
                      }
                      className="w-16 p-1 rounded-md bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-800 font-mono text-center font-bold text-emerald-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Check-in Question
                  </label>
                  <input
                    type="text"
                    value={formData.mcqQuestion}
                    onChange={(e) =>
                      setFormData({ ...formData, mcqQuestion: e.target.value })
                    }
                    className="w-full p-2 rounded-md bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-800 text-xs"
                    placeholder="e.g. What is the average time complexity of std::sort in C++ for N elements?"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Options (Select radio for Correct Answer)
                  </label>
                  <div className="space-y-1.5">
                    {formData.mcqOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="correctOption"
                          checked={formData.mcqAnswer === opt && opt.trim().length > 0}
                          onChange={() =>
                            setFormData({ ...formData, mcqAnswer: opt })
                          }
                          className="accent-emerald-600 cursor-pointer"
                          title="Mark this option as the correct answer"
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const newOpts = [...formData.mcqOptions];
                            const oldVal = newOpts[idx];
                            newOpts[idx] = e.target.value;
                            setFormData({
                              ...formData,
                              mcqOptions: newOpts,
                              mcqAnswer:
                                formData.mcqAnswer === oldVal
                                  ? e.target.value
                                  : formData.mcqAnswer,
                            });
                          }}
                          className="flex-1 p-1.5 rounded-md bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-800 text-xs"
                          placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="pt-3 border-t border-gray-200 dark:border-zinc-800 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  variant="outline"
                  size="sm"
                  className="text-xs cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="text-xs cursor-pointer bg-blue-600 hover:bg-blue-700 text-white font-bold gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingId ? "Save Changes" : "Create Topic"}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
