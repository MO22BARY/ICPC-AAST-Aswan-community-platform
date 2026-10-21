// src/context/WorkspaceContext.tsx
"use client";

import {
  createContext,
  useContext,
  useReducer,
  useCallback,
  ReactNode,
  Dispatch,
} from "react";

/* ============================================================
 * 1. Domain Types
 * ============================================================ */

export interface WorkspaceTask {
  id: string;
  title: string;
  problemUrl: string;
  platform: "CODEFORCES" | "VJUDGE" | "INTERNAL";
  rating?: number | null;
  isCompleted: boolean;
  // true for CODEFORCES tasks: `isCompleted` is derived from a real, synced AC
  // submission — it can NEVER be toggled by a manual click (see TaskList).
  autoTracked: boolean;
}

export interface WorkspaceSheet {
  id: string;
  title: string;
  level?: number | null;
  /** Direct link to the whole sheet on Codeforces (from the stored description). */
  sheetUrl?: string | null;
  /** XP this sheet has actually paid out, summed from the ledger. */
  xpEarned: number;
  tasks: WorkspaceTask[];
}

interface TaskState {
  sheets: WorkspaceSheet[];
  isLoading: boolean;
  error: string | null;
}

interface WorkspaceState {
  task: TaskState;
}

/* ============================================================
 * 2. Actions (discriminated union per slice, keeps reducers isolated)
 * ============================================================ */

type TaskAction =
  | { type: "TASK/LOAD_START" }
  | { type: "TASK/LOAD_SUCCESS"; payload: WorkspaceSheet[] }
  | { type: "TASK/LOAD_ERROR"; payload: string };

type WorkspaceAction = { slice: "task"; action: TaskAction };

/* ============================================================
 * 3. Reducers — one per slice, combined at the top level
 * ============================================================ */

function taskReducer(state: TaskState, action: TaskAction): TaskState {
  switch (action.type) {
    case "TASK/LOAD_START":
      return { ...state, isLoading: true, error: null };
    case "TASK/LOAD_SUCCESS":
      return { ...state, isLoading: false, sheets: action.payload };
    case "TASK/LOAD_ERROR":
      return { ...state, isLoading: false, error: action.payload };
    default:
      return state;
  }
}

function rootReducer(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
  switch (action.slice) {
    case "task":
      return { ...state, task: taskReducer(state.task, action.action) };
    default:
      return state;
  }
}

const initialState: WorkspaceState = {
  task: {
    sheets: [],
    isLoading: false,
    error: null,
  },
};

/* ============================================================
 * 4. Context + Provider
 * ============================================================ */

interface WorkspaceContextValue {
  state: WorkspaceState;
  dispatch: Dispatch<WorkspaceAction>;
  fetchSheets: () => Promise<void>;
  activeSheets: WorkspaceSheet[];
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(rootReducer, initialState);

  const fetchSheets = useCallback(async () => {
    dispatch({ slice: "task", action: { type: "TASK/LOAD_START" } });
    try {
      const res = await fetch("/api/sheets");
      if (!res.ok) throw new Error("Failed to load sheets");
      const data = await res.json();
      dispatch({ slice: "task", action: { type: "TASK/LOAD_SUCCESS", payload: data.sheets } });
    } catch (err) {
      dispatch({
        slice: "task",
        action: { type: "TASK/LOAD_ERROR", payload: (err as Error).message },
      });
    }
  }, []);

  const value: WorkspaceContextValue = {
    state,
    dispatch,
    fetchSheets,
    activeSheets: state.task.sheets,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

/* ============================================================
 * 5. Consumer hooks (narrow, purpose-specific — avoids re-render storms)
 * ============================================================ */

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used within a WorkspaceProvider");
  return ctx;
}
