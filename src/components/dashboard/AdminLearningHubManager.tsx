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
  AUTHORABLE_LEVELS,
  LEVEL_1,
  levelBadgeLabel,
  levelGroupLabel,
  type AuthorableLevel,
} from "@/lib/squad-level";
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
  Eye,
  HelpCircle,
  Save,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { ChoiceInput } from "@/components/forms/choice-input";
import { SearchInput } from "@/components/forms/search-input";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";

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
  level: LEVEL_1,
  week: 1,
  group: levelGroupLabel(LEVEL_1),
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
  } = useLearningMaterials();

  const [selectedLevel, setSelectedLevel] = useState<"all" | AuthorableLevel>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  // Form modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<TopicFormData>(DEFAULT_FORM);
  const [isSavingTopic, setIsSavingTopic] = useState(false);
  const [deletingTopicId, setDeletingTopicId] = useState<string | null>(null);
  const [expandedTipId, setExpandedTipId] = useState<string | null>(null);

  // Level options — the editable group label mirrors what deriveSquadLevel() reads
  // out of squad names, so topics and cohorts of the same level line up.
  const levelPresets = AUTHORABLE_LEVELS.map((level) => ({
    label: levelBadgeLabel(level),
    value: level,
    group: levelGroupLabel(level),
  }));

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

  const orderedMaterials = [...filteredMaterials].sort(
    (a, b) => a.level - b.level || a.week - b.week
  );

  const showFeedback = (msg: string, tone: "success" | "error" = "success") => {
    setFeedback({ msg, tone });
    setTimeout(() => setFeedback(null), 4500);
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    const levelForNewTopic = selectedLevel === "all" ? LEVEL_1 : selectedLevel;
    setFormData({
      ...DEFAULT_FORM,
      level: levelForNewTopic,
      group: levelGroupLabel(levelForNewTopic),
      week: materials.filter((m) => m.level === levelForNewTopic).length + 1,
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

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingTopic) return;
    if (!formData.topic.trim()) {
      showFeedback("Please provide a topic title.", "error");
      return;
    }

    const cleanedOptions = formData.mcqOptions.map((o) => o.trim()).filter(Boolean);
    const mcqQuestion = formData.mcqQuestion.trim();

    // The check-in answer is a grading key — never default or invent one.
    if (mcqQuestion || cleanedOptions.length > 0) {
      if (!mcqQuestion) {
        showFeedback("An MCQ check-in needs a question, not only options.", "error");
        return;
      }
      if (cleanedOptions.length < 2) {
        showFeedback("An MCQ check-in needs at least two non-empty options.", "error");
        return;
      }
      if (!cleanedOptions.includes(formData.mcqAnswer.trim())) {
        showFeedback("Select the correct answer with the radio button next to one of the options.", "error");
        return;
      }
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

    const payload: Omit<MasterMaterialWeek, "id"> = {
      group: formData.group.trim() || `Level ${formData.level}`,
      level: Number(formData.level),
      week: Number(formData.week),
      topic: formData.topic.trim(),
      description: formData.description.trim(),
      slidesUrl: formData.slidesUrl.trim(),
      recordUrl: formData.recordUrl.trim(),
      tips: tipsArray,
      mcqQuestion,
      mcqOptions: cleanedOptions,
      mcqAnswer: mcqQuestion ? formData.mcqAnswer.trim() : "",
      xpReward: Number(formData.xpReward) || 15,
    };

    const weekLabel = `Week ${formData.week}: "${formData.topic.trim()}"`;
    setIsSavingTopic(true);
    try {
      if (editingId) {
        await updateMaterial(editingId, payload);
        showFeedback(`Saved changes to ${weekLabel}`);
      } else {
        await addMaterial(payload);
        showFeedback(`Added new topic for ${weekLabel}`);
      }
    } catch (error) {
      showFeedback(error instanceof Error ? error.message : "Failed to save the topic.", "error");
      return;
    } finally {
      setIsSavingTopic(false);
    }

    router.refresh();
    setIsFormOpen(false);
  };

  const handleDelete = async (m: MasterMaterialWeek) => {
    if (
      !confirm(
        `Are you sure you want to delete Week ${m.week} (${m.topic})? This cannot be undone.`
      ) || deletingTopicId
    ) {
      return;
    }
    setDeletingTopicId(m.id);
    try {
      await deleteMaterial(m.id);
    } catch (error) {
      showFeedback(error instanceof Error ? error.message : "Failed to delete the topic.", "error");
      return;
    } finally {
      setDeletingTopicId(null);
    }
    router.refresh();
    showFeedback(`Deleted Week ${m.week} topic.`);
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Toast Feedback */}
      {feedback && (
        <AlertBanner
          variant={feedback.tone}
          onDismiss={() => setFeedback(null)}
          className="animate-in fade-in duration-200"
        >
          <span className="font-semibold">{feedback.msg}</span>
        </AlertBanner>
      )}

      {/* Control Card Header */}
      <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
        <SectionHeader
          icon={BookOpen}
          title={
            <>
              Curriculum topics
              <span className="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">
                {materials.length} {materials.length === 1 ? "topic" : "topics"}
              </span>
            </>
          }
          actions={
            <>
              <Button
                onClick={() => setIsPreviewMode(!isPreviewMode)}
                variant={isPreviewMode ? "default" : "outline"}
                size="sm"
                className="h-8 cursor-pointer gap-1.5 text-xs"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{isPreviewMode ? "Exit Preview" : "Preview Trainee View"}</span>
              </Button>

              <Button
                onClick={handleOpenAdd}
                variant="primaryBlue"
                size="sm"
                className="h-8 cursor-pointer gap-1.5 text-xs font-bold"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Topic</span>
              </Button>
            </>
          }
        />

        {/* Level Filters & Search Toolbar */}
        {!isPreviewMode && (
          <div className="mt-4 flex flex-col justify-between gap-3 border-t border-gray-100 pt-3 dark:border-zinc-800 md:flex-row md:items-center">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="mr-1 text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Level
              </span>
              <SegmentedToggle<"all" | AuthorableLevel>
                ariaLabel="Filter topics by level"
                value={selectedLevel}
                onChange={(v) => setSelectedLevel(v)}
                options={[
                  { value: "all", label: `All (${materials.length})` },
                  ...AUTHORABLE_LEVELS.map((level) => ({
                    value: level,
                    label: `${levelBadgeLabel(level)} (${materials.filter((m) => m.level === level).length})`,
                  })),
                ]}
              />
            </div>

            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search topic or concept..."
              className="min-w-[200px] sm:min-w-[240px]"
            />
          </div>
        )}
      </div>

      {/* Trainee View Live Preview */}
      {isPreviewMode ? (
        <div className="space-y-2">
          <div className="bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900/60 p-3 rounded-lg flex items-center justify-between text-xs text-sky-900 dark:text-sky-200">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>
                <strong>Live Trainee View:</strong> This is the exact interactive Learning Hub trainees see on their dashboard.
              </span>
            </div>
            <Button
              onClick={() => setIsPreviewMode(false)}
              variant="link"
              className="h-auto cursor-pointer px-0 py-0 text-xs font-bold text-sky-700 underline-offset-0 hover:underline dark:text-sky-400"
            >
              Back to Edit Mode
            </Button>
          </div>
          <LearningHubCard
            currentLevel={selectedLevel === "all" ? null : selectedLevel}
            showLevelSelector={true}
          />
        </div>
      ) : (
        /* Management Cards List */
        <div className="space-y-3">
          {filteredMaterials.length === 0 ? (
            <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              {!isLoaded ? (
                <EmptyState
                  icon={BookOpen}
                  title="Loading topics"
                  hint="Reading the saved weeks…"
                  className="p-4"
                />
              ) : materials.length === 0 ? (
                <>
                  <EmptyState
                    icon={BookOpen}
                    title="No topics yet"
                    hint="Add the first week: slides, recording, and optionally a code tip and check-in."
                    className="p-4"
                  />
                  <div className="flex justify-center pb-2">
                    <Button
                      onClick={handleOpenAdd}
                      variant="primaryBlue"
                      size="sm"
                      className="h-8 cursor-pointer gap-1.5 text-xs font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add first topic</span>
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <EmptyState
                    icon={BookOpen}
                    title="No topic matches this filter"
                    hint="Pick another level or clear the search."
                    className="p-4"
                  />
                  <div className="flex justify-center pb-2">
                    <Button
                      onClick={() => {
                        setSelectedLevel("all");
                        setSearchQuery("");
                      }}
                      variant="outline"
                      size="sm"
                      className="h-8 cursor-pointer text-xs"
                    >
                      <span>Clear filters</span>
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : (
            orderedMaterials.map((m) => {
              const hasDetail = (m.tips?.length ?? 0) > 0 || !!m.mcqQuestion;
              const isDetailExpanded = expandedTipId === m.id;
              const missing = [!m.slidesUrl && "slides", !m.recordUrl && "recording"].filter(Boolean);

              return (
                <div
                  key={m.id}
                  className="rounded-lg border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1 min-w-0">
                      {/* Top Badges */}
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <StatusPill
                          color="sky"
                          className="text-[11px] dark:bg-sky-900/40 dark:text-sky-300"
                        >
                          {m.group}
                        </StatusPill>
                        <StatusPill
                          color="neutral"
                          className="text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-300"
                        >
                          Week {m.week}
                        </StatusPill>
                        {m.mcqQuestion && (
                          <StatusPill
                            color="emerald"
                            className="text-[11px] dark:bg-emerald-900/40"
                          >
                            +{m.xpReward || 15} XP check-in
                          </StatusPill>
                        )}
                      </div>

                      {/* Topic Title */}
                      <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 leading-snug">
                        {m.topic}
                      </h3>

                      {/* Description */}
                      <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                        {m.description}
                      </p>

                      {/* Resource links — what exists; what is still missing is one short note */}
                      <div className="flex flex-wrap items-center gap-2 pt-1.5">
                        {m.slidesUrl && (
                          <a
                            href={m.slidesUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:border-amber-400 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
                          >
                            <FileText className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                            <span>Slides</span>
                            <ExternalLink className="h-3 w-3 text-amber-500" />
                          </a>
                        )}

                        {m.recordUrl && (
                          <a
                            href={m.recordUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-800 hover:border-red-400 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                          >
                            <Video className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                            <span>Recording</span>
                            <ExternalLink className="h-3 w-3 text-red-500" />
                          </a>
                        )}

                        {missing.length > 0 && (
                          <span className="text-[11px] text-gray-400 dark:text-gray-500">
                            No {missing.join(" or ")} yet
                          </span>
                        )}

                        {hasDetail && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setExpandedTipId(isDetailExpanded ? null : m.id)
                            }
                            className="h-auto cursor-pointer gap-1 rounded bg-gray-100 px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-200 hover:text-gray-700 dark:bg-zinc-800 dark:text-gray-300 dark:hover:bg-zinc-700 dark:hover:text-gray-300"
                          >
                            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                            <span>{isDetailExpanded ? "Hide details" : "Code tip & check-in"}</span>
                          </Button>
                        )}
                      </div>

                      {/* Expandable Pro Tips & MCQ Preview */}
                      {isDetailExpanded && (
                        <div className="mt-3 p-3.5 bg-gray-50 dark:bg-zinc-950 rounded-lg border border-gray-200 dark:border-zinc-800 space-y-3 animate-in fade-in duration-150">
                          {/* Tips */}
                          {m.tips?.map((t, idx) => (
                            <div key={idx} className="space-y-1.5">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-gray-100">
                                <Code2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                <span>{t.title}</span>
                              </div>
                              {t.codeSnippet && (
                                <pre className="p-2.5 bg-white dark:bg-zinc-900 rounded border border-gray-200 dark:border-zinc-800 font-mono text-[11px] text-gray-800 dark:text-gray-200 overflow-x-auto">
                                  {t.codeSnippet}
                                </pre>
                              )}
                              {t.notes && (
                                <p className="text-[11px] text-gray-600 dark:text-gray-400 pl-3 border-l-2 border-sky-400 dark:border-sky-500">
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
                        className="text-xs h-8 gap-1.5 cursor-pointer hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                        <span>Edit</span>
                      </Button>

                      <Button
                        onClick={() => handleDelete(m)}
                        disabled={deletingTopicId !== null}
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

      {/* Edit & Create Modal (Radix Dialog primitive) */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="flex max-h-[90vh] max-w-2xl flex-col overflow-hidden border-gray-300 bg-white dark:border-zinc-800 dark:bg-zinc-900"
        >
          <DialogHeader className="pr-6">
            <DialogTitle className="flex items-center gap-2 text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100">
              <BookOpen className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <span>{editingId ? `Edit Week ${formData.week} Topic` : "Add New Learning Hub Week Topic"}</span>
            </DialogTitle>
          </DialogHeader>

          {/* Modal Form Body */}
          <Form
            onSubmit={handleSaveForm}
            className="max-h-[70vh] min-h-0 space-y-4 overflow-y-auto pr-1 text-xs"
          >
            {/* Level, Week & Group */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Training Level *" labelClassName="text-xs font-bold">
                <Select
                  value={String(formData.level)}
                  onValueChange={(v) => {
                    const newLvl = Number(v);
                    const matchingPreset = levelPresets.find((p) => p.value === newLvl);
                    setFormData({
                      ...formData,
                      level: newLvl,
                      group: matchingPreset ? matchingPreset.group : formData.group,
                    });
                  }}
                >
                  <SelectTrigger className="h-9 text-xs font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {levelPresets.map((preset) => (
                      <SelectItem key={preset.value} value={String(preset.value)}>
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Week Number *" labelClassName="text-xs font-bold">
                <Input
                  type="number"
                  min={1}
                  max={52}
                  value={formData.week}
                  onChange={(e) =>
                    setFormData({ ...formData, week: Number(e.target.value) || 1 })
                  }
                  className="text-xs font-mono border-gray-300 bg-gray-50 dark:border-zinc-800 dark:bg-zinc-950"
                  required
                />
              </FormField>

              <FormField label="Display Group Label" labelClassName="text-xs font-bold">
                <Input
                  type="text"
                  value={formData.group}
                  onChange={(e) =>
                    setFormData({ ...formData, group: e.target.value })
                  }
                  className="text-xs border-gray-300 bg-gray-50 dark:border-zinc-800 dark:bg-zinc-950"
                  placeholder="e.g. Intermediate (Level 1)"
                />
              </FormField>
            </div>

            {/* Topic Title */}
            <FormField label="Topic Title *" labelClassName="text-xs font-bold">
              <Input
                type="text"
                value={formData.topic}
                onChange={(e) =>
                  setFormData({ ...formData, topic: e.target.value })
                }
                className="text-xs font-semibold border-gray-300 bg-gray-50 dark:border-zinc-800 dark:bg-zinc-950"
                placeholder="e.g. C++ Basics, Fast I/O & Complexity"
                required
              />
            </FormField>

            {/* Description */}
            <FormField label="Topic Description & Scope" labelClassName="text-xs font-bold">
              <Textarea
                rows={2}
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="text-xs border-gray-300 bg-gray-50 dark:border-zinc-800 dark:bg-zinc-950"
                placeholder="Brief summary of what trainees will learn this week..."
              />
            </FormField>

            {/* Resource Links */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                label="Lecture Slides URL (Google Slides / PDF)"
                labelClassName="text-xs font-bold"
              >
                <Input
                  type="url"
                  value={formData.slidesUrl}
                  onChange={(e) =>
                    setFormData({ ...formData, slidesUrl: e.target.value })
                  }
                  className="text-[11px] font-mono border-gray-300 bg-gray-50 dark:border-zinc-800 dark:bg-zinc-950"
                  placeholder="https://docs.google.com/presentation/..."
                />
              </FormField>

              <FormField
                label="Session Recording URL (YouTube / Drive)"
                labelClassName="text-xs font-bold"
              >
                <Input
                  type="url"
                  value={formData.recordUrl}
                  onChange={(e) =>
                    setFormData({ ...formData, recordUrl: e.target.value })
                  }
                  className="text-[11px] font-mono border-gray-300 bg-gray-50 dark:border-zinc-800 dark:bg-zinc-950"
                  placeholder="https://www.youtube.com/watch?v=..."
                />
              </FormField>
            </div>

            {/* Pro Tip & Code Snippet */}
            <div className="p-3.5 rounded-lg border border-gray-200 dark:border-zinc-800 bg-gray-50/70 dark:bg-zinc-950/60 space-y-3">
              <div className="flex items-center gap-1.5 font-bold text-gray-800 dark:text-gray-200">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                <span>Pro Tip &amp; Implementation Code (Optional)</span>
              </div>

              <FormField label="Tip Title" labelClassName="text-[11px] text-gray-600 dark:text-gray-400">
                <Input
                  type="text"
                  value={formData.tipTitle}
                  onChange={(e) =>
                    setFormData({ ...formData, tipTitle: e.target.value })
                  }
                  className="text-xs border-gray-300 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                  placeholder="e.g. Fast I/O in competitive programming"
                />
              </FormField>

              <FormField label="C++ Code Snippet" labelClassName="text-[11px] text-gray-600 dark:text-gray-400">
                <Textarea
                  rows={3}
                  value={formData.tipCodeSnippet}
                  onChange={(e) =>
                    setFormData({ ...formData, tipCodeSnippet: e.target.value })
                  }
                  className="text-[11px] font-mono leading-relaxed border-gray-300 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                  placeholder="ios_base::sync_with_stdio(false);\ncin.tie(NULL);"
                />
              </FormField>

              <FormField
                label="Explanation / Warning Notes"
                labelClassName="text-[11px] text-gray-600 dark:text-gray-400"
              >
                <Input
                  type="text"
                  value={formData.tipNotes}
                  onChange={(e) =>
                    setFormData({ ...formData, tipNotes: e.target.value })
                  }
                  className="text-xs border-gray-300 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                  placeholder="e.g. endl flushes buffer every time causing TLE with large output."
                />
              </FormField>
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
                  <Input
                    type="number"
                    min={5}
                    max={50}
                    value={formData.xpReward}
                    onChange={(e) =>
                      setFormData({ ...formData, xpReward: Number(e.target.value) || 15 })
                    }
                    className="h-8 w-16 text-center text-xs font-mono font-bold text-emerald-600 border-gray-300 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>
              </div>

              <FormField label="Check-in Question" labelClassName="text-[11px] text-gray-600 dark:text-gray-400">
                <Input
                  type="text"
                  value={formData.mcqQuestion}
                  onChange={(e) =>
                    setFormData({ ...formData, mcqQuestion: e.target.value })
                  }
                  className="text-xs border-gray-300 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                  placeholder="e.g. What is the average time complexity of std::sort in C++ for N elements?"
                />
              </FormField>

              <FormField
                label="Options (Select radio for Correct Answer)"
                labelClassName="text-[11px] text-gray-600 dark:text-gray-400"
              >
                <div className="space-y-1.5">
                  {formData.mcqOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <ChoiceInput
                        type="radio"
                        name="correctOption"
                        checked={formData.mcqAnswer === opt && opt.trim().length > 0}
                        onChange={() =>
                          setFormData({ ...formData, mcqAnswer: opt })
                        }
                        controlClassName="accent-emerald-600"
                        title="Mark this option as the correct answer"
                      />
                      <Input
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
                        className="flex-1 h-8 text-xs border-gray-300 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                        placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                      />
                    </div>
                  ))}
                </div>
              </FormField>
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
                variant="primaryBlue"
                size="sm"
                disabled={isSavingTopic}
                className="text-xs cursor-pointer font-bold gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{editingId ? "Save Changes" : "Create Topic"}</span>
              </Button>
            </div>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
