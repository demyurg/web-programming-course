import { useEffect, useState } from "react";
import type { Answer, AvailableSet, Result, AttemptA6 } from "./model/domain";
import * as api from "./api/trainerApi";
import { ConnectScreen } from "./components/ConnectScreen";
import { SetSelector } from "./components/SetSelector";
import { TaskList } from "./components/TaskList";
import { TaskCard } from "./components/TaskCard";
import { AttemptReview } from "./components/AttemptReview";

const DEFAULT_URL = "http://localhost:3001";

export function App() {
  const [baseUrl, setBaseUrl] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [connectLoading, setConnectLoading] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [restoreFailed, setRestoreFailed] = useState(false);

  const [availableSets, setAvailableSets] = useState<AvailableSet[]>([]);
  const [attempt, setAttempt] = useState<AttemptA6 | null>(null);
  const [attemptLoading, setAttemptLoading] = useState(false);
  const [attemptError, setAttemptError] = useState<string | null>(null);

  // Черновик: ответ, который пользователь ввёл, но сервер ещё не подтвердил.
  // Хранится отдельно от attempt.answers, чтобы ошибка не выглядела успехом.
  const [drafts, setDrafts] = useState<Record<string, Answer>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingTaskId, setSavingTaskId] = useState<string | null>(null);

  const [taskId, setTaskId] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [submitLoading, setSubmitLoading] = useState(false);

  // Сброс всего состояния сессии (при смене сервера / отключении).
  function resetSession() {
    setAttempt(null);
    setResult(null);
    setDrafts({});
    setSaveError(null);
    setAvailableSets([]);
    setTaskId("");
    setRestoreFailed(false);
  }

  async function handleConnect(url: string, code: string) {
    setConnectLoading(true);
    setConnectError(null);
    resetSession();

    try {
      const data = await api.getAvailableSets(url, code);
      setBaseUrl(url);
      setAccessCode(code);
      setAvailableSets(data.sets);
      localStorage.setItem("a6_url", url);
      localStorage.setItem("a6_code", code);
      setIsConnected(true);

      if (data.currentAttemptId) {
        setAttemptLoading(true);
        try {
          const loaded = await api.getAttempt(url, code, data.currentAttemptId);
          setAttempt(loaded);
          setTaskId(loaded.tasks[0]?.id ?? "");
        } catch (e) {
          // Указатель есть, но попытка не читается: нельзя выдавать новую
          // пустую попытку за продолжение. Блокируем старт до явного решения.
          setRestoreFailed(true);
          setConnectError(
            `Не удалось восстановить текущую попытку: ${(e as Error).message}`,
          );
        } finally {
          setAttemptLoading(false);
        }
      }
    } catch (e) {
      setConnectError((e as Error).message);
      setIsConnected(false);
    } finally {
      setConnectLoading(false);
    }
  }

  async function startSet(setId: string) {
    setAttemptLoading(true);
    setAttemptError(null);
    try {
      const data = await api.createAttempt(baseUrl, accessCode, setId);
      setAttempt(data);
      setDrafts({});
      setTaskId(data.tasks[0]?.id ?? "");
    } catch (e) {
      setAttemptError((e as Error).message);
    } finally {
      setAttemptLoading(false);
    }
  }

  function changeAnswer(next: Answer) {
    // Только черновик. На сервер уходит отдельным действием.
    setDrafts((prev) => ({ ...prev, [next.taskId]: next }));
    setSaveError(null);
  }

  async function saveAnswer(answer: Answer) {
    if (!attempt) return;
    setSavingTaskId(answer.taskId);
    setSaveError(null);
    try {
      const updated = await api.putAnswer(baseUrl, accessCode, attempt.id, answer);
      setAttempt(updated);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[answer.taskId];
        return next;
      });
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setSavingTaskId(null);
    }
  }

  async function clearAnswer(taskIdToClear: string) {
    if (!attempt) return;
    setSavingTaskId(taskIdToClear);
    setSaveError(null);
    try {
      const updated = await api.deleteAnswer(baseUrl, accessCode, attempt.id, taskIdToClear);
      setAttempt(updated);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[taskIdToClear];
        return next;
      });
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setSavingTaskId(null);
    }
  }

  async function submit() {
    if (!attempt) return;
    setSubmitLoading(true);
    setSaveError(null);
    try {
      const data = await api.submitAttempt(baseUrl, accessCode, attempt.id);
      setResult(data);
      setAttempt((prev) => (prev ? { ...prev, status: "submitted" } : prev));
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setSubmitLoading(false);
    }
  }

  // Начальное восстановление сессии из localStorage.
  useEffect(() => {
    const savedUrl = localStorage.getItem("a6_url");
    const savedCode = localStorage.getItem("a6_code");
    console.log("restore:", savedUrl, savedCode);
    if (savedUrl && savedCode) void handleConnect(savedUrl, savedCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isConnected) {
    return (
      <main className="app">
        <ConnectScreen
          defaultUrl={baseUrl || DEFAULT_URL}
          defaultCode={accessCode || ""}
          onConnect={handleConnect}
          loading={connectLoading}
          error={connectError}
        />
      </main>
    );
  }

  if (attemptLoading && !attempt) {
    return <main className="app"><p>Загрузка попытки…</p></main>;
  }

  if (!attempt) {
    return (
      <main className="app">
        <header className="app__header">
  <h1 className="app__title">Тренажёр</h1>
  <button
    className="btn btn--small"
    onClick={() => {
      setIsConnected(false);
      resetSession();
      localStorage.removeItem("a6_url");
      localStorage.removeItem("a6_code");
    }}
  >
    Отключиться
  </button>
</header>
{connectError && <p className="error">{connectError}</p>}
{restoreFailed && (
  <div className="notice">
    <p>Продолжение недоступно. Начать новую попытку?</p>
    <button className="btn" onClick={() => setRestoreFailed(false)}>
      Начать новую
    </button>
  </div>
)}
        {!restoreFailed && (
          <>
            {attemptError && <p className="error">{attemptError}</p>}
            <SetSelector sets={availableSets} onSelect={startSet} loading={attemptLoading} />
          </>
        )}
      </main>
    );
  }

  const currentTask = attempt.tasks.find((t) => t.id === taskId) ?? attempt.tasks[0];
  const serverAnswer = attempt.answers.find((a) => a.taskId === currentTask?.id);
  const draft = currentTask ? drafts[currentTask.id] : undefined;
  const submitted = attempt.status === "submitted" || !!result;
  const busy = savingTaskId !== null || submitLoading;

  return (
    <main className="app">
      <header className="app__header">
  <h1 className="app__title">Тренажёр</h1>
  <p className="app__subtitle">
    Попытка: <strong>{attempt.id.slice(0, 8)}…</strong> · статус: {attempt.status}
  </p>
  <button
    className="btn btn--small"
    onClick={() => {
      setIsConnected(false);
      resetSession();
      localStorage.removeItem("a6_url");
      localStorage.removeItem("a6_code");
    }}
  >
    Отключиться
  </button>
</header>

      <div className="layout">
        <TaskList
          tasks={attempt.tasks}
          selectedId={currentTask?.id ?? ""}
          disabled={busy}
          onSelect={setTaskId}
        />

        <section aria-label="Текущее задание">
          {currentTask && (
            <TaskCard
              task={currentTask}
              answer={draft ?? serverAnswer}
              pending={!!draft}
              saving={savingTaskId === currentTask.id}
              disabled={submitted}
              busy={busy}
              onChange={changeAnswer}
              onSave={() => draft && void saveAnswer(draft)}
              onClear={() => void clearAnswer(currentTask.id)}
            />
          )}

          <div className="nav-buttons">
            <button
              className="btn btn--primary"
              disabled={busy || submitted}
              onClick={() => void submit()}
            >
              {submitLoading ? "Отправка…" : "Завершить"}
            </button>
          </div>

          {saveError && (
            <div className="notice" role="alert">
              <p>Ошибка сохранения: {saveError}</p>
              <button
                className="btn"
                disabled={!draft || savingTaskId !== null}
                onClick={() => draft && void saveAnswer(draft)}
              >
                Повторить
              </button>
            </div>
          )}

          <AttemptReview tasks={attempt.tasks} answers={attempt.answers} result={result} />
        </section>
      </div>
    </main>
  );
}