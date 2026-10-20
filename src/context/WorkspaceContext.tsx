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
  | { type: "TASK/LOAD_ERROR"; payload: string }
  | { type: "TASK/SET_TASK_COMPLETED"; payload: { taskId: string; sheetId: string; isCompleted: boolean } }
  | { type: "TASK/ADJUST_SHEET_XP"; payload: { sheetId: string; delta: number } };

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
    case "TASK/SET_TASK_COMPLETED": {
      // autoTracked (Codeforces) tasks are never manually completable — solving
      // it on Codeforces is what flips isCompleted (via the solve sync), so
      // silently ignore any attempt to toggle one here.
      return {
        ...state,
        sheets: state.sheets.map((sheet) =>
          sheet.id !== action.payload.sheetId
            ? sheet
            : {
                ...sheet,
                tasks: sheet.tasks.map((t) =>
                  t.id === action.payload.taskId && !t.autoTracked
                    ? { ...t, isCompleted: action.payload.isCompleted }
                    : t
                ),
              }
        ),
      };
    }
    case "TASK/ADJUST_SHEET_XP": {
      // The toggle response carries the real ledger delta (including the +50
      // completion bonus), so the counter moves by exactly what was paid.
      return {
        ...state,
        sheets: state.sheets.map((sheet) =>
          sheet.id === action.payload.sheetId
            ? { ...sheet, xpEarned: Math.max(0, sheet.xpEarned + action.payload.delta) }
            : sheet
        ),
      };
    }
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
  setTaskCompleted: (taskId: string, sheetId: string, isCompleted: boolean) => void;
  adjustSheetXp: (sheetId: string, delta: number) => void;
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

  const setTaskCompleted = useCallback((taskId: string, sheetId: string, isCompleted: boolean) => {
    dispatch({
      slice: "task",
      action: { type: "TASK/SET_TASK_COMPLETED", payload: { taskId, sheetId, isCompleted } },
    });
  }, []);

  const adjustSheetXp = useCallback((sheetId: string, delta: number) => {
    dispatch({ slice: "task", action: { type: "TASK/ADJUST_SHEET_XP", payload: { sheetId, delta } } });
  }, []);

  const value: WorkspaceContextValue = {
    state,
    dispatch,
    fetchSheets,
    setTaskCompleted,
    adjustSheetXp,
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
