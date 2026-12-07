import { useEffect, useState } from "react";
import type {
  Answer,
  RequestState,
  Result,
  ServerAttempt,
  TrainingSet,
} from "./model/domain";
import * as api from "./api/trainerApi";
import { TaskList } from "./components/TaskList";
import { TaskCard } from "./components/TaskCard";
import { AttemptReview } from "./components/AttemptReview";

const SET_ID = "web-basics";
const ATTEMPT_KEY = "attemptId";

export function App() {
  const [set, setSet] = useState<TrainingSet | null>(null);
  const [setState, setSetState] = useState<RequestState>({ status: "idle" });

  const [attempt, setAttempt] = useState<ServerAttempt | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(
    () => localStorage.getItem(ATTEMPT_KEY),
  );
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const [taskId, setTaskId] = useState<string>("");
  const [saveState, setSaveState] = useState<RequestState>({ status: "idle" });

  const [result, setResult] = useState<Result | null>(null);
  const [submitState, setSubmitState] = useState<RequestState>({ status: "idle" });

  // 1. Загрузка модуля
  async function loadSet() {
    setSetState({ status: "loading" });
    try {
      const data = await api.loadSet(SET_ID);
      setSet(data);
      setTaskId((prev) => prev || data.tasks[0]?.id || "");
      setSetState({ status: "success" });
    } catch (e) {
      setSetState({ status: "error", message: (e as Error).message });
    }
  }

  // 2. Восстановление по attemptId или создание
  async function bootAttempt() {
    if (attemptId) {
      try {
        const data = await api.getAttempt(attemptId);
        setAttempt(data);
        setTaskId((prev) => prev || data.answers[0]?.taskId || "");
        return;
      } catch {
        localStorage.removeItem(ATTEMPT_KEY);
        setAttemptId(null);
        setRestoreError("Восстановить подтверждённую попытку нельзя.");
      }
    }
  }

  async function startNew() {
    setRestoreError(null);
    try {
      const data = await api.createAttempt(SET_ID);
      setAttempt(data);
      setAttemptId(data.id);
      localStorage.setItem(ATTEMPT_KEY, data.id);
      setResult(null);
    } catch (e) {
      setSaveState({ status: "error", message: (e as Error).message });
    }
  }

  useEffect(() => {
    void loadSet();
    void bootAttempt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveAnswer(next: Answer) {
    if (!attempt) return;
    setAttempt((prev) =>
      prev
        ? {
            ...prev,
            answers: [
              ...prev.answers.filter((a) => a.taskId !== next.taskId),
              next,
            ],
          }
        : prev,
    );
    setSaveState({ status: "loading" });
    try {
      const data = await api.putAnswer(attempt.id, next, true);
      setAttempt(data);
      setSaveState({ status: "success" });
    } catch (e) {
      setSaveState({ status: "error", message: (e as Error).message });
    }
  }

  async function clearAnswer(id: string) {
    if (!attempt) return;
    setAttempt((prev) =>
      prev
        ? { ...prev, answers: prev.answers.filter((a) => a.taskId !== id) }
        : prev,
    );
    setSaveState({ status: "loading" });
    try {
      const data = await api.deleteAnswer(attempt.id, id);
      setAttempt(data);
      setSaveState({ status: "success" });
    } catch (e) {
      setSaveState({ status: "error", message: (e as Error).message });
    }
  }

  // 4. Submit + result
  async function submit() {
    if (!attempt) return;
    setSubmitState({ status: "loading" });
    try {
      const data = await api.submitAttempt(attempt.id);
      setResult(data);
      setSubmitState({ status: "success" });
    } catch (e) {
      setSubmitState({ status: "error", message: (e as Error).message });
    }
  }

  async function reloadResult() {
    if (!attempt) return;
    setSubmitState({ status: "loading" });
    try {
      const data = await api.getResult(attempt.id);
      setResult(data);
      setSubmitState({ status: "success" });
    } catch (e) {
      setSubmitState({ status: "error", message: (e as Error).message });
    }
  }


  if (!set) {
    return (
      <main className="app">
        <h1>Тренажёр</h1>
        {setState.status === "loading" && <p>Загрузка модуля…</p>}
        {setState.status === "error" && (
          <div>
            <p>Ошибка загрузки: {setState.message}</p>
            <button className="btn" onClick={() => void loadSet()}>
              Повторить
            </button>
          </div>
        )}
      </main>
    );
  }

  const currentTask = set.tasks.find((t) => t.id === taskId) ?? set.tasks[0];
  const currentAnswer = attempt?.answers.find(
    (a) => a.taskId === currentTask?.id,
  );
  const submitted = attempt?.status === "submitted" || !!result;
  const busy =
    saveState.status === "loading" || submitState.status === "loading";

  return (
    <main className="app">
      <header>
        <h1 className="app__title">{set.title}</h1>
        {attempt && (
          <p className="app__subtitle">
            Попытка: <strong>{attempt.id}</strong> · статус: {attempt.status}
          </p>
        )}
        {restoreError && (
          <div className="notice">
            <p>{restoreError}</p>
            <button className="btn btn--primary" onClick={() => void startNew()}>
              Начать новую попытку
            </button>
          </div>
        )}
      </header>

      {!attempt && !restoreError && (
        <button className="btn btn--primary" onClick={() => void startNew()}>
          Начать попытку
        </button>
      )}

      {attempt && (
        <div className="layout">
          <TaskList
            tasks={set.tasks}
            selectedId={currentTask?.id ?? ""}
            disabled={busy}
            onSelect={setTaskId}
          />

          <section aria-label="Текущее задание">
            {currentTask && (
              <TaskCard
  task={currentTask}
  answer={currentAnswer}
  disabled={submitted} // Блокируем всё только если попытка завершена
  busy={busy}          // Передаем состояние загрузки отдельно для кнопок
  onChange={(next) => void saveAnswer(next)}
  onClear={() => void clearAnswer(currentTask.id)}
/>
            )}

            <div className="nav-buttons">
              <button
                className="btn btn--primary"
                disabled={busy || submitted}
                onClick={() => void submit()}
              >
                Завершить
              </button>
              <button
                className="btn"
                disabled={busy || !submitted}
                onClick={() => void reloadResult()}
              >
                Обновить результат
              </button>
            </div>

            {saveState.status === "error" && (
              <div className="notice">
                <p>Ошибка сохранения: {saveState.message}. Ввод сохранён локально.</p>
                <button
                  className="btn"
                  onClick={() => currentAnswer && void saveAnswer(currentAnswer)}
                >
                  Повторить
                </button>
              </div>
            )}

            {submitState.status === "error" && (
              <div className="notice">
                <p>Ошибка: {submitState.message}</p>
                <button className="btn" onClick={() => void submit()}>
                  Повторить
                </button>
              </div>
            )}

            <AttemptReview
              tasks={set.tasks}
              answers={attempt.answers}
              result={result}
            />
          </section>
        </div>
      )}
    </main>
  );
}