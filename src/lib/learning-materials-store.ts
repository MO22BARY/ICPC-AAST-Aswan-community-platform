"use client";

import { useApi } from "@/hooks/use-api";
import { apiErrorMessage } from "@/lib/api-error";

/** One weekly topic of a level, with the links trainees open. */
export interface LearningTopic {
  id: string;
  /** Cohort label stored on the row, e.g. "Intermediate (Level 1)". */
  group: string;
  level: number;
  /** One of the camp's, or from before it. */
  camp: boolean;
  week: number;
  topic: string;
  description: string;
  slidesUrl: string;
  recordUrl: string;
}

const FIELD_LABELS: Record<string, string> = {
  group: "Group label",
  week: "Week",
  camp: "Season",
  topic: "Title",
  description: "Description",
  slidesUrl: "Slides link",
  recordUrl: "Recording link",
};

/** The Learning Hub's topics: the member's own, or every one of them for the staff who run it. */
export function useLearningMaterials(whose: "mine" | "all") {
  const { data, failed, refetch } = useApi<{ materials: LearningTopic[] }>(whose === "mine" ? "/api/materials?mine" : "/api/materials");

  /** The list is read again after a write, so a refused save never leaves a phantom topic. */
  const send = async (url: string, init: RequestInit): Promise<void> => {
    const response = await fetch(url, init).catch(() => {
      throw new Error("Network error. Nothing was changed.");
    });
    if (!response.ok) {
      const answer = await response.json().catch(() => null);
      throw new Error(apiErrorMessage(answer, "The topic could not be saved.", FIELD_LABELS));
    }
    refetch();
  };

  const saveTopic = (id: string | null, topic: Omit<LearningTopic, "id">) =>
    send("/api/materials", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { id, ...topic } : topic),
    });

  const deleteTopic = (id: string) =>
    send(`/api/materials?id=${encodeURIComponent(id)}`, { method: "DELETE" });

  return { topics: data?.materials ?? null, failed, refetch, saveTopic, deleteTopic };
}
