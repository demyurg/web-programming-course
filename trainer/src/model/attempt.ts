import type { Answer, Task, Result, AvailableSetSummary } from "./domain";

export type ViewMode = "connect" | "select-set" | "task" | "overview" | "result";

export type State = {
  apiUrl: string;
  accessCode: string;
  availableSets: AvailableSetSummary[];
  selectedSetTitle: string;
  tasks: Task[];
  answers: Record<string, Answer>;
  pendingAnswers: Record<string, Answer | null>;
  currentIndex: number;
  status: "in-progress" | "submitted";
  view: ViewMode;
  attemptId: string | null;
  result: Result | null;
  loading: boolean;
  error: string | null;
};

export type Action =
  | { type: "connectionUpdated"; apiUrl: string; accessCode: string }
  | { type: "catalogLoaded"; sets: AvailableSetSummary[] }
  | {
      type: "attemptLoaded";
      attemptId: string;
      setTitle: string;
      tasks: Task[];
      answers: Record<string, Answer>;
      status: "in-progress" | "submitted";
      result?: Result | null;
    }
  | { type: "answerChanged"; answer: Answer }
  | { type: "answerDeleted"; taskId: string }
  | { type: "answerSynced"; taskId: string; value: Answer | null }
  | { type: "moved"; index: number }
  | { type: "viewChanged"; view: ViewMode }
  | { type: "submitted"; result: Result }
  | { type: "setLoading"; loading: boolean }
  | { type: "setError"; error: string | null }
  | { type: "disconnect" };

export const initialState: State = {
  apiUrl: "http://localhost:3001",
  accessCode: "",
  availableSets: [],
  selectedSetTitle: "",
  tasks: [],
  answers: {},
  pendingAnswers: {},
  currentIndex: 0,
  status: "in-progress",
  view: "connect",
  attemptId: null,
  result: null,
  loading: false,
  error: null,
};

export function attemptReducer(state: State, action: Action): State {
  switch (action.type) {
    case "connectionUpdated":
      return {
        ...state,
        apiUrl: action.apiUrl,
        accessCode: action.accessCode,
      };
    case "catalogLoaded":
      return {
        ...state,
        availableSets: action.sets,
        view: "select-set",
        loading: false,
        error: null,
      };
    case "attemptLoaded":
      return {
        ...state,
        attemptId: action.attemptId,
        selectedSetTitle: action.setTitle,
        tasks: action.tasks,
        answers: action.answers,
        pendingAnswers: {},
        currentIndex: 0,
        status: action.status,
        result: action.result ?? null,
        view: action.status === "submitted" ? "result" : "task",
        loading: false,
        error: null,
      };
    case "answerChanged": {
      if (state.status === "submitted") return state;
      return {
        ...state,
        answers: { ...state.answers, [action.answer.taskId]: action.answer },
        pendingAnswers: {
          ...state.pendingAnswers,
          [action.answer.taskId]: action.answer,
        },
        error: null,
      };
    }
    case "answerDeleted": {
      if (state.status === "submitted") return state;
      const newAnswers = { ...state.answers };
      delete newAnswers[action.taskId];
      return {
        ...state,
        answers: newAnswers,
        pendingAnswers: { ...state.pendingAnswers, [action.taskId]: null },
        error: null,
      };
    }
    case "answerSynced": {
      const currentPending = state.pendingAnswers[action.taskId];
      if (JSON.stringify(currentPending) !== JSON.stringify(action.value)) {
        return { ...state, loading: false };
      }
      const nextPending = { ...state.pendingAnswers };
      delete nextPending[action.taskId];
      return {
        ...state,
        pendingAnswers: nextPending,
        loading: false,
      };
    }
    case "moved":
      return { ...state, currentIndex: action.index };
    case "viewChanged":
      return { ...state, view: action.view };
    case "submitted":
      return {
        ...state,
        status: "submitted",
        view: "result",
        result: action.result,
        pendingAnswers: {},
        loading: false,
      };
    case "setLoading":
      return { ...state, loading: action.loading };
    case "setError":
      return { ...state, error: action.error, loading: false };
    case "disconnect":
      return {
        ...initialState,
        apiUrl: state.apiUrl,
        accessCode: "",
      };
    default:
      return state;
  }
}

export function isAnswered(task: Task, ans: Answer | undefined): boolean {
  if (!ans) return false;
  if (task.kind === "short-text" && ans.kind === "short-text") {
    return ans.text.trim().length > 0;
  }
  return true;
}