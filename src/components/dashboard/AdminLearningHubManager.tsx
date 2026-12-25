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
  Video,
  FileText,
  Lightbulb,
  Code2,
  Eye,
  HelpCircle,
  Save,
  Check,
  ChevronDown,
  ChevronUp,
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
import { SearchInput } from "@/components/forms/search-input";
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { Toast } from "@/components/feedback/toast";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { RowAction, SettingsList, SettingsPanel, SettingsRow } from "@/components/layout/settings-list";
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
    if (deletingTopicId) return;
    if (!(await confirmAction({ title: `Delete Week ${m.week}: ${m.topic}?`, action: "Delete topic" }))) {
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
    <>
      {feedback && (
        <Toast
          variant={feedback.tone}
          onDismiss={() => setFeedback(null)}>
          {feedback.msg}
        </Toast>
      )}

      <SettingsPanel>
        <SectionHeader
          icon={BookOpen}
          title="Materials"
          subtitle="Weekly topics with their slides and recordings."
          actions={
            <>
              <Button onClick={() => setIsPreviewMode(!isPreviewMode)} variant="outline" size="sm">
                <Eye className="h-3.5 w-3.5" />
                <span>{isPreviewMode ? "Exit preview" : "Preview"}</span>
              </Button>
              <Button onClick={handleOpenAdd} variant="primaryBlue" size="sm">
                <Plus className="h-3.5 w-3.5" />
                <span>Add topic</span>
              </Button>
            </>
          }
        />

        {!isPreviewMode && materials.length > 0 && (
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <SegmentedToggle<"all" | AuthorableLevel>
              ariaLabel="Filter topics by level"
              value={selectedLevel}
              onChange={(v) => setSelectedLevel(v)}
              options={[
                { value: "all", label: "All" },
                ...AUTHORABLE_LEVELS.map((level) => ({ value: level, label: levelBadgeLabel(level) })),
              ]}
            />
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search topics"
              className="w-full sm:w-60"
            />
          </div>
        )}

        {!isPreviewMode &&
          (filteredMaterials.length === 0 ? (
            !isLoaded ? (
              <EmptyState icon={BookOpen} title="Loading topics" />
            ) : materials.length === 0 ? (
              <EmptyState icon={BookOpen} title="No topics yet" hint="Add the first week with Add topic." />
            ) : (
              <EmptyState
                icon={BookOpen}
                title="No topic matches this filter"
                hint="Pick another level or clear the search."
              />
            )
          ) : (
            <SettingsList>
              {orderedMaterials.map((m) => {
                const hasDetail = (m.tips?.length ?? 0) > 0 || !!m.mcqQuestion;
                const isDetailExpanded = expandedTipId === m.id;
                const missing = [!m.slidesUrl && "slides", !m.recordUrl && "recording"].filter(Boolean);

                return (
                  <SettingsRow
                    key={m.id}
                    title={m.topic}
                    badges={
                      <>
                        <StatusPill color="sky">{m.group}</StatusPill>
                        <StatusPill color="neutral">Week {m.week}</StatusPill>
                      </>
                    }
                    actions={
                      <>
                        {hasDetail && (
                          <RowAction
                            icon={isDetailExpanded ? ChevronUp : ChevronDown}
                            label={isDetailExpanded ? "Hide details" : "Code tip & check-in"}
                            expanded={isDetailExpanded}
                            onClick={() => setExpandedTipId(isDetailExpanded ? null : m.id)}
                          />
                        )}
                        <RowAction icon={Edit2} label={`Edit ${m.topic}`} onClick={() => handleOpenEdit(m)} />
                        <RowAction
                          icon={Trash2}
                          label={`Delete ${m.topic}`}
                          tone="danger"
                          disabled={deletingTopicId !== null}
                          onClick={() => handleDelete(m)}
                        />
                      </>
                    }
                  >
                    {m.description && (
                      <p dir="auto" className="mt-1 text-left text-xs leading-relaxed text-gray-600 dark:text-gray-400">
                        {m.description}
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      {m.slidesUrl && (
                        <a
                          href={m.slidesUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="cf-nav-tab inline-flex items-center gap-1.5 font-semibold text-sky-700 hover:underline dark:text-sky-400"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Slides
                        </a>
                      )}
                      {m.recordUrl && (
                        <a
                          href={m.recordUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="cf-nav-tab inline-flex items-center gap-1.5 font-semibold text-sky-700 hover:underline dark:text-sky-400"
                        >
                          <Video className="h-3.5 w-3.5" />
                          Recording
                        </a>
                      )}
                      {missing.length > 0 && (
                        <span className="text-gray-500 dark:text-gray-400">No {missing.join(" or ")} yet</span>
                      )}
                    </div>

                    {isDetailExpanded && (
                      <div className="mt-3 space-y-4 rounded-2xl bg-gray-500/[0.06] p-4 animate-in fade-in duration-150 dark:bg-white/[0.04]">
                        {m.tips?.map((t, idx) => (
                          <div key={idx} className="space-y-1.5">
                            <p className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-gray-100">
                              <Code2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                              {t.title}
                            </p>
                            {t.codeSnippet && (
                              <pre className="overflow-x-auto rounded-lg bg-gray-500/10 p-2.5 font-mono text-[11px] text-gray-800 dark:bg-black/30 dark:text-gray-200">
                                {t.codeSnippet}
                              </pre>
                            )}
                            {t.notes && (
                              <p className="text-xs text-gray-600 dark:text-gray-400">{t.notes}</p>
                            )}
                          </div>
                        ))}

                        {m.mcqQuestion && (
                          <div className="space-y-1.5">
                            <p className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-gray-100">
                              <HelpCircle className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                              {m.mcqQuestion}
                            </p>
                            <ul className="grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
                              {m.mcqOptions?.map((opt, oIdx) => {
                                const isCorrect = opt.trim() === m.mcqAnswer?.trim();
                                return (
                                  <li
                                    key={oIdx}
                                    className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${
                                      isCorrect
                                        ? "bg-emerald-500/15 font-bold text-emerald-900 dark:text-emerald-200"
                                        : "text-gray-600 dark:text-gray-400"
                                    }`}
                                  >
                                    <span className="min-w-0 flex-1 break-words">{opt}</span>
                                    {isCorrect && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </SettingsRow>
                );
              })}
            </SettingsList>
          ))}
      </SettingsPanel>

      {isPreviewMode && (
        <LearningHubCard
          currentLevel={selectedLevel === "all" ? null : selectedLevel}
          showLevelSelector={true}
        />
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
              <span>{editingId ? "Edit topic" : "New topic"}</span>
            </DialogTitle>
          </DialogHeader>

          {/* Modal Form Body */}
          <Form
            onSubmit={handleSaveForm}
            className="flex min-h-0 flex-1 flex-col text-xs"
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1 pb-4">
              {/* Level, Week & Group */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Level" labelClassName="text-xs font-bold">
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

              <FormField label="Week" labelClassName="text-xs font-bold">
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

              <FormField label="Group label" labelClassName="text-xs font-bold">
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
            <FormField label="Title" labelClassName="text-xs font-bold">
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
            <FormField label="Description" labelClassName="text-xs font-bold">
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
                label="Slides link"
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
                label="Recording link"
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
                <span>Code tip (optional)</span>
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
            </div>

            {/* Modal Buttons — pinned outside the scroll area so Save never hides */}
            <div className="shrink-0 pt-3 border-t border-gray-200 dark:border-zinc-800 flex items-center justify-end gap-2">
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
                <span>{editingId ? "Save changes" : "Create topic"}</span>
              </Button>
            </div>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
