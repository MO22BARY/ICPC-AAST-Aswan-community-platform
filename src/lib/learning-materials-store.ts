"use client";

import { useState, useEffect, useCallback } from "react";
import { MasterMaterialWeek } from "@/lib/master-plan-data";

export type { MasterMaterialWeek };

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

  const addMaterial = useCallback((material: Omit<MasterMaterialWeek, "id"> & { id?: string }) => {
    const optimistic = { ...material, id: material.id || crypto.randomUUID() } as MasterMaterialWeek;
    setMaterials((current) => [optimistic, ...current]);
    void fetch("/api/materials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(optimistic),
    }).then(async (response) => {
      if (!response.ok) throw new Error("Failed to save material");
      const data = await response.json();
      if (data.material) setMaterials((current) => current.map((item) => item.id === optimistic.id ? data.material : item));
    }).catch((error) => console.error("Failed to persist material:", error));
    return optimistic;
  }, []);

  const updateMaterial = useCallback((id: string, changes: Partial<MasterMaterialWeek>) => {
    setMaterials((current) => current.map((item) => item.id === id ? { ...item, ...changes } : item));
    void fetch("/api/materials", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...changes }),
    }).catch((error) => console.error("Failed to persist material update:", error));
    return materials.find((item) => item.id === id) || null;
  }, [materials]);

  const deleteMaterial = useCallback((id: string) => {
    setMaterials((current) => current.filter((item) => item.id !== id));
    void fetch(`/api/materials?id=${encodeURIComponent(id)}`, { method: "DELETE" })
      .catch((error) => console.error("Failed to persist material deletion:", error));
    return true;
  }, []);

  return {
    materials,
    isLoaded,
    addMaterial,
    updateMaterial,
    deleteMaterial,
    resetMaterials: () => materials,
  };
}
