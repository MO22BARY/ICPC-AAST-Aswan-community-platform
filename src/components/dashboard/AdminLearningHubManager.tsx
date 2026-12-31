// src/components/dashboard/AdminLearningHubManager.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { type LearningTopic, useLearningMaterials } from "@/lib/learning-materials-store";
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
  Eye,
  Save,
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
import { SeasonField, SeasonPill } from "@/components/forms/season-field";
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { Toast } from "@/components/feedback/toast";
import { EmptyState } from "@/components/feedback/empty-state";
import { LoadFailed } from "@/components/feedback/load-failed";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { RowAction, SettingsList, SettingsPanel, SettingsRow } from "@/components/layout/settings-list";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";

type TopicForm = Omit<LearningTopic, "id">;

const EMPTY_TOPIC: TopicForm = {
  level: LEVEL_1,
  camp: false,
  week: 1,
  group: levelGroupLabel(LEVEL_1),
  topic: "",
  description: "",
  slidesUrl: "",
  recordUrl: "",
};

/** `campStartsOn` is the camp's first day, or null in a community that runs none. */
export function AdminLearningHubManager({ campStartsOn }: { campStartsOn: string | null }) {
  const router = useRouter();
  const { topics, failed, refetch, saveTopic, deleteTopic } = useLearningMaterials("all");

  const [selectedLevel, setSelectedLevel] = useState<"all" | AuthorableLevel>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  // Form modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<TopicForm>(EMPTY_TOPIC);
  const [isSavingTopic, setIsSavingTopic] = useState(false);
  const [deletingTopicId, setDeletingTopicId] = useState<string | null>(null);

  // Level options — the editable group label mirrors what deriveSquadLevel() reads
  // out of squad names, so topics and cohorts of the same level line up.
  const levelPresets = AUTHORABLE_LEVELS.map((level) => ({
    label: levelBadgeLabel(level),
    value: level,
    group: levelGroupLabel(level),
  }));

  const query = searchQuery.trim().toLowerCase();
  const shownTopics = (topics ?? [])
    .filter((m) => selectedLevel === "all" || m.level === selectedLevel)
    .filter((m) => [m.topic, m.description, m.group, `week ${m.week}`].some((text) => text.toLowerCase().includes(query)))
    .sort((a, b) => Number(b.camp) - Number(a.camp) || a.level - b.level || a.week - b.week);

  const showFeedback = (msg: string, tone: "success" | "error" = "success") => {
    setFeedback({ msg, tone });
  };

  /** The week after the last one this level has in that season. */
  const nextWeek = (level: number, camp: boolean) =>
    Math.max(0, ...(topics ?? []).filter((m) => m.level === level && m.camp === camp).map((m) => m.week)) + 1;

  const handleOpenAdd = () => {
    setEditingId(null);
    const levelForNewTopic = selectedLevel === "all" ? LEVEL_1 : selectedLevel;
    const camp = campStartsOn !== null;
    setFormData({
      ...EMPTY_TOPIC,
      level: levelForNewTopic,
      group: levelGroupLabel(levelForNewTopic),
      camp,
      week: nextWeek(levelForNewTopic, camp),
    });
    setIsFormOpen(true);
  };

  const handleOpenEdit = ({ id, ...topic }: LearningTopic) => {
    setEditingId(id);
    setFormData(topic);
    setIsFormOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingTopic) return;
    if (!formData.topic.trim()) {
      showFeedback("Please provide a topic title.", "error");
      return;
    }

    const topic: TopicForm = {
      level: formData.level,
      camp: formData.camp,
      week: formData.week,
      group: formData.group.trim() || `Level ${formData.level}`,
      topic: formData.topic.trim(),
      description: formData.description.trim(),
      slidesUrl: formData.slidesUrl.trim(),
      recordUrl: formData.recordUrl.trim(),
    };

    const weekLabel = `Week ${formData.week}: "${formData.topic.trim()}"`;
    setIsSavingTopic(true);
    try {
      await saveTopic(editingId, topic);
      showFeedback(editingId ? `Saved changes to ${weekLabel}` : `Added new topic for ${weekLabel}`);
    } catch (error) {
      showFeedback(error instanceof Error ? error.message : "Failed to save the topic.", "error");
      return;
    } finally {
      setIsSavingTopic(false);
    }

    router.refresh();
    setIsFormOpen(false);
  };

  const handleDelete = async (m: LearningTopic) => {
    if (deletingTopicId) return;
    if (!(await confirmAction({ title: `Delete Week ${m.week}: ${m.topic}?`, action: "Delete topic" }))) {
      return;
    }
    setDeletingTopicId(m.id);
    try {
      await deleteTopic(m.id);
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

        {!isPreviewMode && !!topics?.length && (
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
          (failed ? (
            <LoadFailed what="The topics" onRetry={refetch} />
          ) : shownTopics.length === 0 ? (
            !topics ? (
              <EmptyState icon={BookOpen} title="Loading topics" />
            ) : topics.length === 0 ? (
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
              {shownTopics.map((m) => {
                const missing = [!m.slidesUrl && "slides", !m.recordUrl && "recording"].filter(Boolean);

                return (
                  <SettingsRow
                    key={m.id}
                    title={m.topic}
                    badges={
                      <>
                        <StatusPill color="sky">{m.group}</StatusPill>
                        <StatusPill color="neutral">Week {m.week}</StatusPill>
                        {campStartsOn && <SeasonPill camp={m.camp} />}
                      </>
                    }
                    actions={
                      <>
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
                      <p dir="auto" className="mt-1 whitespace-pre-line text-xs leading-relaxed text-gray-600 dark:text-gray-400">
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
                      ...(editingId ? {} : { week: nextWeek(newLvl, formData.camp) }),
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
                  className="text-xs font-mono"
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
                  className="text-xs"
                  placeholder="e.g. Intermediate (Level 1)"
                />
              </FormField>
            </div>

            {campStartsOn && (
              <SeasonField
                value={formData.camp}
                onChange={(camp) =>
                  setFormData({ ...formData, camp, ...(editingId ? {} : { week: nextWeek(formData.level, camp) }) })
                }
                campStartsOn={campStartsOn}
                labelClassName="text-xs font-bold"
              />
            )}

            {/* Topic Title */}
            <FormField label="Title" labelClassName="text-xs font-bold">
              <Input
                type="text"
                value={formData.topic}
                onChange={(e) =>
                  setFormData({ ...formData, topic: e.target.value })
                }
                className="text-xs font-semibold"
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
                className="text-xs"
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
                  className="text-[11px] font-mono"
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
                  className="text-[11px] font-mono"
                  placeholder="https://www.youtube.com/watch?v=..."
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
