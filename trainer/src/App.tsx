import { useCallback, useEffect, useRef, useReducer } from "react";
import type { Answer, Task, TrainingSet } from "./model/domain";
import { isAnswerFilled } from "./model/attemptRules";
import { TaskList } from "./components/TaskList";
import { TaskCard } from "./components/TaskCard";
import { AttemptReview } from "./components/AttemptReview";
import { ModuleList, type SetSummary } from "./components/ModuleList";
import { ConnectionScreen } from "./components/ConnectionScreen";
import {
  fetchSets,
  fetchSet,
  createAttempt,
  fetchAttempt,
  saveAnswer as apiSaveAnswer,
  deleteAnswer as apiDeleteAnswer,
  submitAttempt,
  fetchResult,
  type Attempt,
  type Result,
  type RequestState,
} from "./api/trainerApi";

const ATTEMPT_KEY = "trainer-attempt-id";
const SET_KEY = "trainer-set-id";

type Phase = "choose" | "attempt";

type State = {
  phase: Phase;
  sets: SetSummary[];
  set: TrainingSet | null;
  attempt: Attempt | null;
  answers: Answer[];
  currentIndex: number;
  showReview: boolean;
  request: RequestState;
  result: Result | null;
};

type Action =
  | { type: "SETS_LOADED"; sets: SetSummary[] }
  | { type: "SET_SELECTED"; set: TrainingSet }
  | { type: "ATTEMPT_LOADED"; attempt: Attempt }
  | { type: "REQUEST_STARTED" }
  | { type: "REQUEST_SUCCEEDED" }
  | { type: "REQUEST_FAILED"; message: string }
  | { type: "ANSWER_SET"; answer: Answer }
  | { type: "ANSWER_CLEARED"; taskId: string }
  | { type: "NAV"; index: number }
  | { type: "TOGGLE_REVIEW" }
  | { type: "SUBMITTED"; result: Result }
  | { type: "RESTART"; attempt: Attempt }
  | { type: "BACK_TO_LIST" };

const initialState: State = {
  phase: "choose",
  sets: [],
  set: null,
  attempt: null,
  answers: [],
  currentIndex: 0,
  showReview: false,
  request: { status: "idle" },
  result: null,
};

function reducer(state: State, action: Action): State {
  const locked = state.attempt?.status !== "in-progress";
  switch (action.type) {
    case "SETS_LOADED":
      return { ...state, sets: action.sets };
    case "SET_SELECTED":
      return { ...state, phase: "attempt", set: action.set };
    case "ATTEMPT_LOADED":
      return { ...state, attempt: action.attempt, answers: action.attempt.answers };
    case "REQUEST_STARTED":
      return { ...state, request: { status: "loading" } };
    case "REQUEST_SUCCEEDED":
      return { ...state, request: { status: "success" } };
    case "REQUEST_FAILED":
      return { ...state, request: { status: "error", message: action.message } };
    case "ANSWER_SET":
      if (locked) return state;
      return {
        ...state,
        answers: state.answers.some((a) => a.taskId === action.answer.taskId)
          ? state.answers.map((a) =>
              a.taskId === action.answer.taskId ? action.answer : a
            )
          : [...state.answers, action.answer],
      };
    case "ANSWER_CLEARED":
      if (locked) return state;
      return { ...state, answers: state.answers.filter((a) => a.taskId !== action.taskId) };
    case "NAV":
      return { ...state, currentIndex: action.index };
    case "TOGGLE_REVIEW":
      return { ...state, showReview: !state.showReview };
    case "SUBMITTED":
      return {
        ...state,
        attempt: state.attempt ? { ...state.attempt, status: "submitted" } : state.attempt,
        result: action.result,
        showReview: false,
      };
    case "RESTART":
      return {
        ...state,
        attempt: action.attempt,
        answers: action.attempt.answers,
        currentIndex: 0,
        showReview: false,
        result: null,
        request: { status: "idle" },
      };
    case "BACK_TO_LIST":
      return { ...initialState, sets: state.sets };
    default:
      return state;
  }
}

export function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const retryRef = useRef<(() => Promise<void>) | null>(null);

  const runRequest = useCallback(async (work: () => Promise<void>) => {
    dispatch({ type: "REQUEST_STARTED" });
    retryRef.current = work;
    try {
      await work();
      dispatch({ type: "REQUEST_SUCCEEDED" });
    } catch (e) {
      dispatch({ type: "REQUEST_FAILED", message: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    runRequest(async () => {
      const sets = await fetchSets();
      if (!cancelled) dispatch({ type: "SETS_LOADED", sets });
    });
    return () => { cancelled = true; };
  }, [runRequest]);

  const handleSelectSet = (setId: string) => {
    try { localStorage.setItem(SET_KEY, setId); } catch {}
    runRequest(async () => {
      const set = await fetchSet(setId);
      dispatch({ type: "SET_SELECTED", set });

      let savedId: string | null = null;
      try { savedId = localStorage.getItem(ATTEMPT_KEY); } catch {}

      let attempt: Attempt;
      if (savedId) {
        try { attempt = await fetchAttempt(savedId); }
        catch { attempt = await createAttempt(setId); }
      } else {
        attempt = await createAttempt(setId);
      }

      dispatch({ type: "ATTEMPT_LOADED", attempt });
      try { localStorage.setItem(ATTEMPT_KEY, attempt.id); } catch {}

      if (attempt.status === "submitted") {
        const result = await fetchResult(attempt.id);
        dispatch({ type: "SUBMITTED", result });
      }
    });
  };

  const handleRestart = () => {
    if (!state.set) return;
    try { localStorage.removeItem(ATTEMPT_KEY); } catch {}
    runRequest(async () => {
      const newAttempt = await createAttempt(state.set!.id);
      try { localStorage.setItem(ATTEMPT_KEY, newAttempt.id); } catch {}
      dispatch({ type: "RESTART", attempt: newAttempt });
    });
  };

  if (state.phase === "choose") {
    if (state.request.status === "loading" && state.sets.length === 0) {
      return <ConnectionScreen status="loading" />;
    }
    if (state.request.status === "error" && state.sets.length === 0) {
      return (
        <ConnectionScreen
          status="error"
          message={state.request.message}
          onRetry={() => retryRef.current?.()}
        />
      );
    }
    return <ModuleList sets={state.sets} onSelect={handleSelectSet} />;
  }

  if (!state.set || !state.attempt) {
    const req = state.request;
    return (
      <ConnectionScreen
        status={req.status === "error" ? "error" : "loading"}
        message={req.status === "error" ? req.message : undefined}
        onRetry={() => retryRef.current?.()}
      />
    );
  }

  const tasks: Task[] = state.set.tasks;
  const currentTask = tasks[state.currentIndex];
  const currentAnswer = currentTask
    ? state.answers.find((a) => a.taskId === currentTask.id)
    : undefined;
  const loading = state.request.status === "loading";
  const locked = state.attempt.status !== "in-progress";
  const filledCount = tasks.filter((t: Task) =>
    isAnswerFilled(state.answers.find((a) => a.taskId === t.id))
  ).length;

  const handleAnswerChange = (answer: Answer) => {
    dispatch({ type: "ANSWER_SET", answer });
    const attemptId = state.attempt!.id;
    runRequest(async () => { await apiSaveAnswer(attemptId, answer.taskId, answer); });
  };

  const handleClearAnswer = (taskId: string) => {
    dispatch({ type: "ANSWER_CLEARED", taskId });
    const attemptId = state.attempt!.id;
    runRequest(async () => { await apiDeleteAnswer(attemptId, taskId); });
  };

  const handleSubmit = () => {
    const attemptId = state.attempt!.id;
    runRequest(async () => {
      const result = await submitAttempt(attemptId);
      dispatch({ type: "SUBMITTED", result });
    });
  };

  const errorBanner = state.request.status === "error" && (
    <div className="banner banner-error">
      {state.request.message} — локальный ответ сохранён на экране.
      <span className="spacer" />
      <button className="btn" onClick={() => retryRef.current?.()}>
        Повторить
      </button>
    </div>
  );

  if (locked && state.result) {
    return (
      <main className="app">
        <h1>{state.set.title}</h1>
        {errorBanner}
        <div className="summary">
          <h2>Попытка завершена</h2>
          <div className="summary-score">
            {state.result.score === null ? "Ожидает проверки" : `${state.result.score} / ${state.result.maxScore}`}
          </div>
          <span className={`badge ${state.result.status === "pending-review" ? "badge-pending" : "badge-graded"}`}>
            {state.result.status === "pending-review" ? "⏳ на проверке" : "✓ оценено"}
          </span>
          <ul className="summary-list">
            {state.result.items.map((item) => (
              <li key={item.taskId}>
                <span className="dot" />
                <strong>{item.taskId}:</strong>{" "}
                {item.status === "pending-review" ? "ожидает проверки"
                  : item.status === "correct" ? "верно"
                  : item.status === "incorrect" ? "неверно" : "не отвечено"}
                {item.feedback && ` — ${item.feedback}`}
              </li>
            ))}
          </ul>
          <div className="btn-row">
            <button className="btn btn-success" onClick={handleRestart} disabled={loading}>
              {loading ? <><span className="loading" /> Создание новой попытки…</> : "Начать заново"}
            </button>
            <button className="btn btn-ghost" onClick={() => dispatch({ type: "BACK_TO_LIST" })}>
              К списку модулей
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (state.showReview) {
    return (
      <main className="app">
        <h1>Обзор ответов перед завершением</h1>
        <div className="progress">
          Прогресс: {filledCount} из {tasks.length}
          <span className="progress-bar">
            <span style={{ width: `${(filledCount / tasks.length) * 100}%` }} />
          </span>
        </div>
        {errorBanner}
        <AttemptReview
          tasks={tasks}
          answers={state.answers}
          loading={loading}
          onClear={handleClearAnswer}
          onBack={() => dispatch({ type: "TOGGLE_REVIEW" })}
          onSubmit={handleSubmit}
        />
      </main>
    );
  }

  return (
    <main className="app">
      <h1>{state.set.title}</h1>
      <div className="progress">
        Прогресс: {filledCount} из {tasks.length}
        <span className="progress-bar">
          <span style={{ width: `${(filledCount / tasks.length) * 100}%` }} />
        </span>
        {loading && <><span className="loading" /> сохраняю…</>}
      </div>
      {errorBanner}

      <div className="layout">
        <aside>
          <h2>Список заданий</h2>
          <TaskList
            tasks={tasks}
            currentIndex={state.currentIndex}
            answers={state.answers}
            onSelect={(index) => dispatch({ type: "NAV", index })}
          />
        </aside>
        <section>
          <h2>Задание {state.currentIndex + 1} из {tasks.length}</h2>
          {currentTask && (
            <TaskCard
              task={currentTask}
              answer={currentAnswer}
              disabled={locked}
              onAnswerChange={handleAnswerChange}
              onClearAnswer={() => handleClearAnswer(currentTask.id)}
            />
          )}
          <div className="btn-row">
            <button
              className="btn"
              onClick={() => dispatch({ type: "NAV", index: Math.max(0, state.currentIndex - 1) })}
              disabled={state.currentIndex === 0 || loading}
            >
              Назад
            </button>
            <button
              className="btn"
              onClick={() => dispatch({ type: "NAV", index: Math.min(tasks.length - 1, state.currentIndex + 1) })}
              disabled={state.currentIndex === tasks.length - 1 || loading}
            >
              Далее
            </button>
            <span className="spacer" />
            <button
              className="btn btn-primary"
              onClick={() => dispatch({ type: "TOGGLE_REVIEW" })}
              disabled={loading}
            >
              Обзор и завершение
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}