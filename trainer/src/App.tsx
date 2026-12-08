import { useCallback, useEffect, useRef, useReducer } from "react";
import type { Answer, Task, TrainingSet } from "./model/domain";
import { isAnswerFilled } from "./model/attemptRules";
import { TaskList } from "./components/TaskList";
import { TaskCard } from "./components/TaskCard";
import { AttemptReview } from "./components/AttemptReview";
import {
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

const SET_ID = "web-basics";
const ATTEMPT_KEY = "trainer-attempt-id";

type State = {
  set: TrainingSet | null;
  attempt: Attempt | null;
  answers: Answer[];
  currentIndex: number;
  showReview: boolean;
  request: RequestState;
  result: Result | null;
};

type Action =
  | { type: "SET_LOADED"; set: TrainingSet }
  | { type: "ATTEMPT_LOADED"; attempt: Attempt }
  | { type: "ATTEMPT_CREATED"; attempt: Attempt }
  | { type: "REQUEST_STARTED" }
  | { type: "REQUEST_SUCCEEDED" }
  | { type: "REQUEST_FAILED"; message: string }
  | { type: "ANSWER_SET"; answer: Answer }
  | { type: "ANSWER_CLEARED"; taskId: string }
  | { type: "NAV"; index: number }
  | { type: "TOGGLE_REVIEW" }
  | { type: "SUBMITTED"; result: Result }
  | { type: "RESTART"; attempt: Attempt };

const initialState: State = {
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
    case "SET_LOADED":
      return { ...state, set: action.set };

    case "ATTEMPT_LOADED":
    case "ATTEMPT_CREATED":
      return {
        ...state,
        attempt: action.attempt,
        answers: action.attempt.answers,
        currentIndex: 0,
        showReview: false,
        result: null,
      };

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
      return {
        ...state,
        answers: state.answers.filter((a) => a.taskId !== action.taskId),
      };

    case "NAV":
      return { ...state, currentIndex: action.index };

    case "TOGGLE_REVIEW":
      return { ...state, showReview: !state.showReview };

    case "SUBMITTED":
      return {
        ...state,
        attempt: state.attempt
          ? { ...state.attempt, status: "submitted" }
          : state.attempt,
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
      const set = await fetchSet(SET_ID);
      if (cancelled) return;
      dispatch({ type: "SET_LOADED", set });

      let savedId: string | null = null;
      try {
        savedId = localStorage.getItem(ATTEMPT_KEY);
      } catch {
        /* хранилище недоступно — создаём новую */
      }

      let attempt: Attempt;
      if (savedId) {
        try {
          attempt = await fetchAttempt(savedId);
        } catch {
          attempt = await createAttempt(SET_ID);
        }
      } else {
        attempt = await createAttempt(SET_ID);
      }

      if (cancelled) return;
      dispatch({
        type: savedId ? "ATTEMPT_LOADED" : "ATTEMPT_CREATED",
        attempt,
      });

      try {
        localStorage.setItem(ATTEMPT_KEY, attempt.id);
      } catch {
        /* не критично */
      }

      if (attempt.status === "submitted") {
        const result = await fetchResult(attempt.id);
        if (!cancelled) {
          dispatch({ type: "SUBMITTED", result });
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [runRequest]);

  // НОВЫЙ ОБРАБОТЧИК: начать заново
  const handleRestart = () => {
    // Удаляем старый id попытки из localStorage
    try {
      localStorage.removeItem(ATTEMPT_KEY);
    } catch {
      /* хранилище недоступно */
    }

    // Создаём новую попытку через API
    runRequest(async () => {
      const newAttempt = await createAttempt(SET_ID);
      try {
        localStorage.setItem(ATTEMPT_KEY, newAttempt.id);
      } catch {
        /* не критично */
      }
      dispatch({ type: "RESTART", attempt: newAttempt });
    });
  };

  if (!state.set || !state.attempt) {
    return (
      <main style={{ maxWidth: 800, margin: "40px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
        <h1>Тренажёр</h1>
        {state.request.status === "loading" && <p>Загрузка набора…</p>}
        {state.request.status === "error" && (
          <>
            <p style={{ color: "#d32f2f" }}>
              {state.request.message}. Проверьте, что сервер запущен командой{" "}
              <code>node course/server/server.mjs</code>.
            </p>
            <button
              onClick={() => retryRef.current?.()}
              style={{ padding: "10px 20px", cursor: "pointer" }}
            >
              Повторить
            </button>
          </>
        )}
      </main>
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
    runRequest(async () => {
      await apiSaveAnswer(attemptId, answer.taskId, answer);
    });
  };

  const handleClearAnswer = (taskId: string) => {
    dispatch({ type: "ANSWER_CLEARED", taskId });
    const attemptId = state.attempt!.id;
    runRequest(async () => {
      await apiDeleteAnswer(attemptId, taskId);
    });
  };

  const handleSubmit = () => {
    const attemptId = state.attempt!.id;
    runRequest(async () => {
      const result = await submitAttempt(attemptId);
      dispatch({ type: "SUBMITTED", result });
    });
  };

  const errorBanner = state.request.status === "error" && (
    <div
      style={{
        background: "#fdecea",
        border: "1px solid #d32f2f",
        padding: "10px 14px",
        borderRadius: 6,
        marginBottom: 16,
      }}
    >
      {state.request.message} — локальный ответ сохранён на экране.
      <button
        onClick={() => retryRef.current?.()}
        style={{ marginLeft: 12, padding: "6px 12px", cursor: "pointer" }}
      >
        Повторить
      </button>
    </div>
  );

  // ЭКРАН 1: завершённая попытка
  if (locked && state.result) {
    return (
      <main style={{ maxWidth: 800, margin: "40px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
        <h1>{state.set.title}</h1>
        {errorBanner}
        <section style={{ background: "#f9f9f9", padding: 20, borderRadius: 8 }}>
          <h2>Попытка завершена</h2>
          <p>
            Статус:{" "}
            <strong>
              {state.result.status === "pending-review"
                ? "ожидает проверки"
                : "оценено"}
            </strong>
            <br />
            Оценка:{" "}
            <strong>
              {state.result.score === null
                ? "ожидает проверки"
                : `${state.result.score} из ${state.result.maxScore}`}
            </strong>
          </p>

          <h3>Детали по заданиям:</h3>
          <ul style={{ lineHeight: "1.8" }}>
            {state.result.items.map((item) => (
              <li key={item.taskId}>
                <strong>{item.taskId}:</strong>{" "}
                {item.status === "pending-review"
                  ? "ожидает проверки"
                  : item.status === "correct"
                  ? "верно"
                  : item.status === "incorrect"
                  ? "неверно"
                  : "не отвечено"}
                {item.feedback && ` — ${item.feedback}`}
              </li>
            ))}
          </ul>

          {/* НОВАЯ КНОПКА: начать заново */}
          <button
            onClick={handleRestart}
            disabled={loading}
            style={{
              marginTop: 20,
              padding: "12px 24px",
              cursor: loading ? "default" : "pointer",
              background: "#4caf50",
              color: "white",
              border: "none",
              borderRadius: 4,
              fontSize: 16,
            }}
          >
            {loading ? "Создание новой попытки…" : "Начать заново"}
          </button>
        </section>
      </main>
    );
  }

  // ЭКРАН 2: обзор ответов перед завершением
  if (state.showReview) {
    return (
      <main style={{ maxWidth: 800, margin: "40px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
        <h1>Обзор ответов перед завершением</h1>
        <p style={{ color: "#666", marginBottom: 20 }}>
          Прогресс: {filledCount} из {tasks.length}
        </p>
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

  // ЭКРАН 3: обычное прохождение
  return (
    <main style={{ maxWidth: 800, margin: "40px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
      <h1>{state.set.title}</h1>
      <p style={{ color: "#666", marginBottom: 20 }}>
        Прогресс: {filledCount} из {tasks.length}
        {loading && (
          <span style={{ marginLeft: 12, color: "#1565c0" }}>сохранение…</span>
        )}
      </p>
      {errorBanner}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 30 }}>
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
          <h2>
            Задание {state.currentIndex + 1} из {tasks.length}
          </h2>
          {currentTask && (
            <TaskCard
              task={currentTask}
              answer={currentAnswer}
              disabled={locked}
              onAnswerChange={handleAnswerChange}
              onClearAnswer={() => handleClearAnswer(currentTask.id)}
            />
          )}

          <div style={{ marginTop: 20, display: "flex", gap: 10 }}>
            <button
              onClick={() =>
                dispatch({
                  type: "NAV",
                  index: Math.max(0, state.currentIndex - 1),
                })
              }
              disabled={state.currentIndex === 0 || loading}
              style={{ padding: "10px 20px", cursor: "pointer" }}
            >
              Назад
            </button>
            <button
              onClick={() =>
                dispatch({
                  type: "NAV",
                  index: Math.min(tasks.length - 1, state.currentIndex + 1),
                })
              }
              disabled={state.currentIndex === tasks.length - 1 || loading}
              style={{ padding: "10px 20px", cursor: "pointer" }}
            >
              Далее
            </button>
            <button
              onClick={() => dispatch({ type: "TOGGLE_REVIEW" })}
              disabled={loading}
              style={{ padding: "10px 20px", marginLeft: "auto", cursor: "pointer" }}
            >
              Обзор и завершение
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}