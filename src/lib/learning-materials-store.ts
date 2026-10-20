"use client";

import { useState, useEffect, useCallback } from "react";
import { MasterMaterialWeek } from "@/lib/master-plan-data";

export type { MasterMaterialWeek };

function errorMessageFrom(response: Response, data: any): string {
  if (typeof data?.error === "string") return data.error;
  if (data?.error?.fieldErrors || data?.error?.formErrors) {
    return "The topic was rejected by the server — check the level, week and MCQ fields.";
  }
  if (response.status === 403) return "Only admins can change the Learning Hub.";
  return `Failed to save the learning material (HTTP ${response.status}).`;
}

/**
 * Learning Hub materials store. State only changes after the API confirms the
 * write, so a rejected or failed save can never leave a phantom topic on screen.
 */
export function useLearningMaterials() {
  const [materials, setMaterials] = useState<MasterMaterialWeek[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/materials")
      .then(async (response) => {
        if (!response.ok) throw new Error("Failed to load materials");
        const data = await response.json();
        if (!cancelled) setMaterials(Array.isArray(data.materials) ? data.materials : []);
      })
      .catch((error) => {
        console.error("Failed to load learning materials from the database:", error);
        if (!cancelled) setMaterials([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const addMaterial = useCallback(
    async (material: Omit<MasterMaterialWeek, "id">): Promise<MasterMaterialWeek> => {
      const response = await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(material),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(errorMessageFrom(response, data));
      const saved: MasterMaterialWeek = data.material;
      setMaterials((current) => [saved, ...current]);
      return saved;
    },
    []
  );

  const updateMaterial = useCallback(
    async (id: string, changes: Partial<MasterMaterialWeek>): Promise<MasterMaterialWeek> => {
      const response = await fetch("/api/materials", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...changes }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(errorMessageFrom(response, data));
      const saved: MasterMaterialWeek = data.material;
      setMaterials((current) => current.map((item) => (item.id === id ? saved : item)));
      return saved;
    },
    []
  );

  const deleteMaterial = useCallback(async (id: string): Promise<void> => {
    const response = await fetch(`/api/materials?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(errorMessageFrom(response, data));
    setMaterials((current) => current.filter((item) => item.id !== id));
  }, []);

  return { materials, isLoaded, addMaterial, updateMaterial, deleteMaterial };
}
