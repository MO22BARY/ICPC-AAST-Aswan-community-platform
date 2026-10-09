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
  const [materials, setMaterials] = useState<MasterMaterialWeek[]>(INITIAL_MASTER_MATERIALS);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    // Initial hydration
    const loaded = getStoredMaterials();
    setMaterials(loaded);
    setIsLoaded(true);

    const handleSync = () => {
      setMaterials(getStoredMaterials());
    };

    window.addEventListener(EVENT_NAME, handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener(EVENT_NAME, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const addMaterial = useCallback(
    (material: Omit<MasterMaterialWeek, "id"> & { id?: string }) => {
      return addStoredMaterial(material);
    },
    []
  );

  const updateMaterial = useCallback(
    (id: string, changes: Partial<MasterMaterialWeek>) => {
      return updateStoredMaterial(id, changes);
    },
    []
  );

  const deleteMaterial = useCallback((id: string) => {
    return deleteStoredMaterial(id);
  }, []);

  const resetMaterials = useCallback(() => {
    return resetStoredMaterials();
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
