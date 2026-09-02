// src/context/WorkspaceContext.tsx
"use client";

import {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useMemo,
  ReactNode,
  Dispatch,
} from "react";

/* ============================================================
 * 1. Domain Types
 * ============================================================ */

export type TaskSource = "GLOBAL" | "SQUAD";

export interface WorkspaceTask {
  id: string;
  title: string;
  problemUrl: string;
  platform: "CODEFORCES" | "VJUDGE" | "INTERNAL";
  rating?: number | null;
  isCompleted: boolean;
  // true for CODEFORCES tasks: `isCompleted` is derived from a real, synced AC
  // submission — it can NEVER be toggled by a manual click (see TaskList/markTaskDone).
  autoTracked: boolean;
}

export interface WorkspaceSheet {
  id: string;
  title: string;
  source: TaskSource;
  tasks: WorkspaceTask[];
}

/**
 * Future-proofing slice.
 * Not wired to any UI yet — reserved for the internal
 * C++ problem generator / code evaluator so it can be
 * dropped in later WITHOUT touching TaskState or the UI
 * that already consumes useWorkspace().
 */
export interface EditorState {
  status: "not_initialized" | "loading" | "ready" | "error";
  activeProblemId: string | null;
  sourceCode: string;
  language: "cpp17" | "cpp20" | null;
  lastRunResult: unknown | null; // shape defined once the evaluator ships
}

interface TaskState {
  mode: TaskSource; // which sheet-set is currently active
  activeSquadId: string | null;
  globalSheets: WorkspaceSheet[];
  squadSheets: WorkspaceSheet[];
  isLoading: boolean;
  error: string | null;
}

interface WorkspaceState {
  task: TaskState;
  editor: EditorState; // inert today, functional later
}

/* ============================================================
 * 2. Actions (discriminated union per slice, keeps reducers isolated)
 * ============================================================ */

type TaskAction =
  | { type: "TASK/SET_MODE"; payload: TaskSource }
  | { type: "TASK/SET_ACTIVE_SQUAD"; payload: string | null }
  | { type: "TASK/LOAD_START" }
  | {
      type: "TASK/LOAD_SUCCESS";
      payload: { global: WorkspaceSheet[]; squad: WorkspaceSheet[] };
    }
  | { type: "TASK/LOAD_ERROR"; payload: string }
  | { type: "TASK/MARK_TASK_DONE"; payload: { taskId: string; sheetId: string } }
  | { type: "TASK/SET_TASK_COMPLETED"; payload: { taskId: string; sheetId: string; isCompleted: boolean } };

type EditorAction =
  | { type: "EDITOR/INIT" }
  | { type: "EDITOR/SET_PROBLEM"; payload: string }
  | { type: "EDITOR/SET_SOURCE"; payload: string };

type WorkspaceAction = { slice: "task"; action: TaskAction } | { slice: "editor"; action: EditorAction };

/* ============================================================
 * 3. Reducers — one per slice, combined at the top level
 * ============================================================ */

function taskReducer(state: TaskState, action: TaskAction): TaskState {
  switch (action.type) {
    case "TASK/SET_MODE":
      return { ...state, mode: action.payload };
    case "TASK/SET_ACTIVE_SQUAD":
      return { ...state, activeSquadId: action.payload };
    case "TASK/LOAD_START":
      return { ...state, isLoading: true, error: null };
    case "TASK/LOAD_SUCCESS":
      return {
        ...state,
        isLoading: false,
        globalSheets: action.payload.global,
        squadSheets: action.payload.squad,
      };
    case "TASK/LOAD_ERROR":
      return { ...state, isLoading: false, error: action.payload };
    case "TASK/MARK_TASK_DONE": {
      // autoTracked (Codeforces) tasks are never manually completable — solving
      // it on Codeforces is what flips isCompleted (via the /api/sheets sync),
      // so silently ignore any attempt to toggle one here.
      const patch = (sheets: WorkspaceSheet[]) =>
        sheets.map((sheet) =>
          sheet.id !== action.payload.sheetId
            ? sheet
            : {
                ...sheet,
                tasks: sheet.tasks.map((t) =>
                  t.id === action.payload.taskId && !t.autoTracked ? { ...t, isCompleted: true } : t
                ),
              }
        );
      return {
        ...state,
        globalSheets: patch(state.globalSheets),
        squadSheets: patch(state.squadSheets),
      };
    }
    case "TASK/SET_TASK_COMPLETED": {
      const patch = (sheets: WorkspaceSheet[]) =>
        sheets.map((sheet) =>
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
        );
      return {
        ...state,
        globalSheets: patch(state.globalSheets),
        squadSheets: patch(state.squadSheets),
      };
    }
    default:
      return state;
  }
}

function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "EDITOR/INIT":
      return { ...state, status: "loading" };
    case "EDITOR/SET_PROBLEM":
      return { ...state, activeProblemId: action.payload };
    case "EDITOR/SET_SOURCE":
      return { ...state, sourceCode: action.payload };
    default:
      return state;
  }
}

function rootReducer(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
  switch (action.slice) {
    case "task":
      return { ...state, task: taskReducer(state.task, action.action) };
    case "editor":
      return { ...state, editor: editorReducer(state.editor, action.action) };
    default:
      return state;
  }
}

const initialState: WorkspaceState = {
  task: {
    mode: "GLOBAL",
    activeSquadId: null,
    globalSheets: [],
    squadSheets: [],
    isLoading: false,
    error: null,
  },
  editor: {
    status: "not_initialized",
    activeProblemId: null,
    sourceCode: "",
    language: null,
    lastRunResult: null,
  },
};

/* ============================================================
 * 4. Context + Provider
 * ============================================================ */

interface WorkspaceContextValue {
  state: WorkspaceState;
  dispatch: Dispatch<WorkspaceAction>;
  toggleTaskMode: () => void;
  setActiveSquad: (squadId: string | null) => void;
  fetchSheets: (squadId?: string) => Promise<void>;
  markTaskDone: (taskId: string, sheetId: string) => void;
  setTaskCompleted: (taskId: string, sheetId: string, isCompleted: boolean) => void;
  activeSheets: WorkspaceSheet[];
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(rootReducer, initialState);

  const toggleTaskMode = useCallback(() => {
    dispatch({
      slice: "task",
      action: { type: "TASK/SET_MODE", payload: state.task.mode === "GLOBAL" ? "SQUAD" : "GLOBAL" },
    });
  }, [state.task.mode]);

  const setActiveSquad = useCallback((squadId: string | null) => {
    dispatch({ slice: "task", action: { type: "TASK/SET_ACTIVE_SQUAD", payload: squadId } });
  }, []);

  const fetchSheets = useCallback(async (squadId?: string) => {
    dispatch({ slice: "task", action: { type: "TASK/LOAD_START" } });
    try {
      const params = squadId ? `?squadId=${squadId}` : "";
      const res = await fetch(`/api/sheets${params}`);
      if (!res.ok) throw new Error("Failed to load sheets");
      const data = await res.json();
      dispatch({
        slice: "task",
        action: {
          type: "TASK/LOAD_SUCCESS",
          payload: { global: data.global, squad: data.squad },
        },
      });
    } catch (err) {
      dispatch({
        slice: "task",
        action: { type: "TASK/LOAD_ERROR", payload: (err as Error).message },
      });
    }
  }, []);

  const markTaskDone = useCallback((taskId: string, sheetId: string) => {
    dispatch({ slice: "task", action: { type: "TASK/MARK_TASK_DONE", payload: { taskId, sheetId } } });
  }, []);

  const setTaskCompleted = useCallback((taskId: string, sheetId: string, isCompleted: boolean) => {
    dispatch({
      slice: "task",
      action: { type: "TASK/SET_TASK_COMPLETED", payload: { taskId, sheetId, isCompleted } },
    });
  }, []);

  const activeSheets = useMemo(
    () => (state.task.mode === "GLOBAL" ? state.task.globalSheets : state.task.squadSheets),
    [state.task.mode, state.task.globalSheets, state.task.squadSheets]
  );

  const value: WorkspaceContextValue = {
    state,
    dispatch,
    toggleTaskMode,
    setActiveSquad,
    fetchSheets,
    markTaskDone,
    setTaskCompleted,
    activeSheets,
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

/** Narrow hook the Dual-Task UI actually needs */
export function useTaskMode() {
  const { state, toggleTaskMode, activeSheets, fetchSheets } = useWorkspace();
  return { mode: state.task.mode, toggleTaskMode, activeSheets, isLoading: state.task.isLoading, fetchSheets };
}

/**
 * Reserved hook — inert today (status stays "not_initialized"),
 * but the moment the internal evaluator ships, wire it here.
 * No consumer of useTaskMode()/useWorkspace() needs to change.
 */
export function useCodeEditor() {
  const { state, dispatch } = useWorkspace();
  return {
    editor: state.editor,
    setSource: (code: string) => dispatch({ slice: "editor", action: { type: "EDITOR/SET_SOURCE", payload: code } }),
    setProblem: (problemId: string) =>
      dispatch({ slice: "editor", action: { type: "EDITOR/SET_PROBLEM", payload: problemId } }),
  };
}
