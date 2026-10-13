// src/lib/learning-materials-store.ts
"use client";

import { useState, useEffect, useCallback } from "react";
import {
  INITIAL_MASTER_MATERIALS,
  MasterMaterialWeek,
} from "@/lib/master-plan-data";

export type { MasterMaterialWeek };

const STORAGE_KEY = "icpc_aswan_learning_materials_v1";
const EVENT_NAME = "aswan_learning_materials_changed";

/**
 * Get stored learning materials from localStorage or fall back to INITIAL_MASTER_MATERIALS.
 */
export function getStoredMaterials(): MasterMaterialWeek[] {
  if (typeof window === "undefined") {
    return INITIAL_MASTER_MATERIALS;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_MASTER_MATERIALS));
      return INITIAL_MASTER_MATERIALS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return INITIAL_MASTER_MATERIALS;
  } catch (err) {
    console.error("Failed to read learning materials from localStorage:", err);
    return INITIAL_MASTER_MATERIALS;
  }
}

/**
 * Save learning materials list to localStorage and broadcast event.
 */
export function saveStoredMaterials(materials: MasterMaterialWeek[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(materials));
    window.dispatchEvent(new Event(EVENT_NAME));
  } catch (err) {
    console.error("Failed to save learning materials to localStorage:", err);
  }
}

/**
 * Add a new learning material week/topic.
 */
export function addStoredMaterial(
  material: Omit<MasterMaterialWeek, "id"> & { id?: string }
): MasterMaterialWeek {
  const current = getStoredMaterials();
  const newId = material.id || `mat_custom_${Date.now()}`;
  const newMaterial: MasterMaterialWeek = {
    ...material,
    id: newId,
  };
  const updated = [newMaterial, ...current];
  saveStoredMaterials(updated);
  return newMaterial;
}

/**
 * Update an existing learning material topic by ID.
 */
export function updateStoredMaterial(
  id: string,
  changes: Partial<MasterMaterialWeek>
): MasterMaterialWeek | null {
  const current = getStoredMaterials();
  const index = current.findIndex((m) => m.id === id);
  if (index === -1) return null;

  const updatedItem: MasterMaterialWeek = {
    ...current[index],
    ...changes,
  };
  current[index] = updatedItem;
  saveStoredMaterials([...current]);
  return updatedItem;
}

/**
 * Delete a learning material by ID.
 */
export function deleteStoredMaterial(id: string): boolean {
  const current = getStoredMaterials();
  const next = current.filter((m) => m.id !== id);
  if (next.length === current.length) return false;
  saveStoredMaterials(next);
  return true;
}

/**
 * Reset materials back to the initial curated ICPC curriculum.
 */
export function resetStoredMaterials(): MasterMaterialWeek[] {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_MASTER_MATERIALS));
    window.dispatchEvent(new Event(EVENT_NAME));
  }
  return INITIAL_MASTER_MATERIALS;
}

/**
 * React hook to access and synchronize learning materials across components.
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

    const handleSync = () => {
      setMaterials(getStoredMaterials());
    };

    window.addEventListener(EVENT_NAME, handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      cancelled = true;
      window.removeEventListener(EVENT_NAME, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const addMaterial = useCallback(
    (material: Omit<MasterMaterialWeek, "id"> & { id?: string }) => {
      const optimistic = addStoredMaterial(material);
      setMaterials((current) => [optimistic, ...current]);
      void fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(optimistic),
      }).then(async (response) => {
        if (!response.ok) throw new Error("Failed to save material");
        const data = await response.json();
        if (data.material) {
          setMaterials((current) => current.map((item) => item.id === optimistic.id ? data.material : item));
        }
      }).catch((error) => console.error("Failed to persist material:", error));
      return optimistic;
    },
    []
  );

  const updateMaterial = useCallback(
    (id: string, changes: Partial<MasterMaterialWeek>) => {
      const updated = updateStoredMaterial(id, changes);
      if (updated) {
        setMaterials((current) => current.map((item) => item.id === id ? updated : item));
        void fetch("/api/materials", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, ...changes }),
        }).catch((error) => console.error("Failed to persist material update:", error));
      }
      return updated;
    },
    []
  );

  const deleteMaterial = useCallback((id: string) => {
    const deleted = deleteStoredMaterial(id);
    if (deleted) {
      setMaterials((current) => current.filter((item) => item.id !== id));
      void fetch(`/api/materials?id=${encodeURIComponent(id)}`, { method: "DELETE" })
        .catch((error) => console.error("Failed to persist material deletion:", error));
    }
    return deleted;
  }, []);

  const resetMaterials = useCallback(() => {
    const reset = resetStoredMaterials();
    setMaterials(reset);
    return reset;
  }, []);

  return {
    materials,
    isLoaded,
    addMaterial,
    updateMaterial,
    deleteMaterial,
    resetMaterials,
  };
}
