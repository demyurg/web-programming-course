import { useEffect, useState } from "react";
import type {
  Answer,
  ApiConnection,
  AttemptResult,
  RequestState,
  ServerAttempt,
  TrainingSetSummary,
} from "./domain";
import { findAnswer, getUnansweredTasks, isSameAnswer } from "./attempt";
import {
  DEFAULT_API_BASE_URL,
  createAttempt,
  deleteAnswer,
  getAttempt,
  getAttemptResult,
  getAvailableSets,
  saveAnswer,
  submitAttempt,
} from "./api/trainerApi";
import { ConnectScreen } from "./components/ConnectScreen";
import { ModuleSelect } from "./components/ModuleSelect";
import { TaskList } from "./components/TaskList";
import { TaskCard } from "./components/TaskCard";
import { AttemptReview } from "./components/AttemptReview";
import "./App.css";

const CONNECTION_STORAGE_KEY = "trainer_a6_connection";

function toDraftMap(answers: Answer[]): Record<string, Answer> {
  const map: Record<string, Answer> = {};
  for (const a of answers) map[a.taskId] = a;
  return map;
}

function loadSavedConnection(): ApiConnection | null {
  try {
    const raw = sessionStorage.getItem(CONNECTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof (parsed as ApiConnection).baseUrl === "string" &&
      typeof (parsed as ApiConnection).accessCode === "string" &&
      (parsed as ApiConnection).baseUrl.trim() !== "" &&
      (parsed as ApiConnection).accessCode.trim() !== ""
    ) {
      return {
        baseUrl: (parsed as ApiConnection).baseUrl,
        accessCode: (parsed as ApiConnection).accessCode,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveConnection(connection: ApiConnection) {
  try {
    sessionStorage.setItem(CONNECTION_STORAGE_KEY, JSON.stringify(connection));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function clearSavedConnection() {
  try {
    sessionStorage.removeItem(CONNECTION_STORAGE_KEY);
    localStorage.removeItem("trainer_attempt_id");
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export default function App() {
  const [connection, setConnection] = useState<ApiConnection | null>(null);
  const [lastBaseUrl, setLastBaseUrl] = useState(DEFAULT_API_BASE_URL);
  const [availableSets, setAvailableSets] = useState<TrainingSetSummary[]>([]);
  const [attempt, setAttempt] = useState<ServerAttempt | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Answer>>({});

  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [showReview, setShowReview] = useState(false);
  const [showWarning, setShowWarning] = useState(false);
  const [demoFail, setDemoFail] = useState(false);

  const [connectState, setConnectState] = useState<RequestState>({ status: "idle" });
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [pendingAttemptId, setPendingAttemptId] = useState<string | null>(null);
  const [actionState, setActionState] = useState<RequestState>({ status: "idle" });
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);

  const isBusy = actionState.status === "loading";

  function resetActionError() {
    setActionState({ status: "idle" });
    setRetryAction(null);
  }

  function resetServerState() {
    clearSavedConnection();
    setConnection(null);
    setAvailableSets([]);
    setAttempt(null);
    setResult(null);
    setDrafts({});
    setSelectedTaskId("");
    setShowReview(false);
    setShowWarning(false);
    setDemoFail(false);
    setRestoreError(null);
    setPendingAttemptId(null);
    setConnectState({ status: "idle" });
    resetActionError();
  }

  async function restoreExistingAttempt(
    activeConnection: ApiConnection,
    attemptId: string,
  ) {
    setRestoreError(null);
    setPendingAttemptId(attemptId);
    try {
      const restored = await getAttempt(activeConnection, attemptId);
      setAttempt(restored);
      setDrafts(toDraftMap(restored.answers));
      setSelectedTaskId(restored.tasks[0]?.id ?? "");
      setPendingAttemptId(null);

      if (restored.status === "submitted") {
        const serverResult = await getAttemptResult(activeConnection, restored.id);
        setResult(serverResult);
        setShowReview(true);
      } else {
        setResult(null);
        setShowReview(false);
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Не удалось прочитать текущую попытку с сервера.";
      setAttempt(null);
      setResult(null);
      setDrafts({});
      setRestoreError(
        `Сервер указал текущую попытку (${attemptId}), но прочитать её не удалось: ${message}`,
      );
    }
  }

  async function connectToServer(nextConnection: ApiConnection) {
    setConnectState({ status: "loading" });
    setLastBaseUrl(nextConnection.baseUrl);
    setRestoreError(null);
    setPendingAttemptId(null);
    setAttempt(null);
    setResult(null);
    setDrafts({});
    setSelectedTaskId("");
    setShowReview(false);
    setShowWarning(false);
    resetActionError();

    try {
      const available = await getAvailableSets(nextConnection);
      setConnection(nextConnection);
      saveConnection(nextConnection);
      setAvailableSets(available.sets);

      if (available.currentAttemptId) {
        await restoreExistingAttempt(nextConnection, available.currentAttemptId);
      }

      setConnectState({ status: "success" });
    } catch (err) {
      clearSavedConnection();
      setConnection(null);
      setAvailableSets([]);
      const message =
        err instanceof Error ? err.message : "Не удалось подключиться к серверу.";
      setConnectState({ status: "error", message });
    }
  }

  useEffect(() => {
    const saved = loadSavedConnection();
    if (saved) {
      void connectToServer(saved);
    }
  }, []);

  async function runAction(
    fn: (useDemoFail: boolean) => Promise<void>,
    useDemoFail = demoFail,
  ) {
    setActionState({ status: "loading" });
    setRetryAction(null);
    try {
      await fn(useDemoFail);
      setActionState({ status: "success" });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Ошибка при обращении к серверу.";
      setActionState({ status: "error", message });
      setRetryAction(() => () => {
        setDemoFail(false);
        void runAction(fn, false);
      });
    }
  }

  function handleStartModule(setId: string) {
    if (!connection) return;
    void runAction(async (fail) => {
      const created = await createAttempt(connection, setId, fail);
      setAttempt(created);
      setResult(null);
      setDrafts(toDraftMap(created.answers));
      setShowReview(false);
      setShowWarning(false);
      setSelectedTaskId(created.tasks[0]?.id ?? "");
    });
  }

  function handleSave(answer: Answer) {
    if (!connection || !attempt || attempt.status === "submitted") return;
    void runAction(async (fail) => {
      const updated = await saveAnswer(connection, attempt.id, answer, fail);
      setAttempt(updated);
      const confirmed = findAnswer(updated.answers, answer.taskId);
      if (confirmed) {
        setDrafts((prev) => ({ ...prev, [answer.taskId]: confirmed }));
      }
    });
  }

  function handleClear(taskId: string) {
    if (!connection || !attempt || attempt.status === "submitted") return;

    if (!findAnswer(attempt.answers, taskId)) {
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[taskId];
        return next;
      });
      return;
    }

    void runAction(async (fail) => {
      const updated = await deleteAnswer(connection, attempt.id, taskId, fail);
      setAttempt(updated);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[taskId];
        return next;
      });
    });
  }

  function handleSubmit() {
    if (!connection || !attempt || attempt.status === "submitted") return;
    void runAction(async (fail) => {
      const serverResult = await submitAttempt(connection, attempt.id, fail);
      setResult(serverResult);
      setAttempt((prev) => (prev ? { ...prev, status: "submitted" } : prev));
      setShowWarning(false);
      setShowReview(true);
    });
  }

  if (!connection) {
    return (
      <main className="app">
        <header className="app-header">
          <h1>Тренажёр</h1>
          <p className="subtitle">Подключитесь к учебному или контрольному серверу</p>
        </header>
        <ConnectScreen
          initialBaseUrl={lastBaseUrl}
          isLoading={connectState.status === "loading"}
          error={connectState.status === "error" ? connectState.message : null}
          onConnect={(next) => void connectToServer(next)}
        />
      </main>
    );
  }

  if (restoreError) {
    return (
      <main className="app">
        <header className="app-header">
          <h1>Тренажёр</h1>
          <p className="subtitle">Сервер: {connection.baseUrl}</p>
        </header>
        <section className="empty-state">
          <h2>Не удалось восстановить попытку</h2>
          <div className="error-box" role="alert">
            <p>{restoreError}</p>
          </div>
          <div className="card-actions">
            {pendingAttemptId && (
              <button
                type="button"
                className="action-button primary"
                disabled={connectState.status === "loading"}
                onClick={() => void restoreExistingAttempt(connection, pendingAttemptId)}
              >
                Повторить чтение попытки
              </button>
            )}
            <button
              type="button"
              className="action-button"
              onClick={resetServerState}
            >
              Сменить сервер или код
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (!attempt) {
    return (
      <main className="app">
        <header className="app-header">
          <h1>Тренажёр</h1>
          <p className="subtitle">Сервер: {connection.baseUrl}</p>
        </header>
        <ModuleSelect
          sets={availableSets}
          isBusy={isBusy}
          error={actionState.status === "error" ? actionState.message : null}
          onStart={handleStartModule}
          onDisconnect={resetServerState}
        />
      </main>
    );
  }

  const tasks = attempt.tasks;
  const currentSetTitle =
    availableSets.find((s) => s.id === attempt.setId)?.title ?? attempt.setId;
  const selectedIndex = tasks.findIndex((t) => t.id === selectedTaskId);
  const safeIndex = selectedIndex >= 0 ? selectedIndex : 0;
  const selectedTask = tasks[safeIndex];
  const confirmedAnswers = attempt.answers;
  const unanswered = getUnansweredTasks(tasks, confirmedAnswers);
  const missingNumbers = unanswered
    .map((t) => "№" + (tasks.indexOf(t) + 1))
    .join(", ");
  const hasUnsavedChanges = tasks.some(
    (t) => !isSameAnswer(drafts[t.id], findAnswer(confirmedAnswers, t.id)),
  );

  const errorBanner = actionState.status === "error" && (
    <div className="error-box" role="alert">
      <p>{actionState.message}</p>
      {retryAction && (
        <button
          type="button"
          className="action-button"
          onClick={retryAction}
          disabled={isBusy}
        >
          Повторить
        </button>
      )}
    </div>
  );

  return (
    <main className="app">
      <header className="app-header">
        <div className="header-bar">
          <div>
            <h1>{currentSetTitle}</h1>
            <p className="subtitle">
              {connection.baseUrl} · {tasks.length} заданий · Попытка: {attempt.id}
            </p>
          </div>
          <button
            type="button"
            className="action-button"
            onClick={resetServerState}
            disabled={isBusy}
          >
            Сменить сервер
          </button>
        </div>
        {attempt.status === "in-progress" && (
          <label className="demo-fail-toggle">
            <input
              type="checkbox"
              checked={demoFail}
              onChange={(e) => setDemoFail(e.target.checked)}
              disabled={isBusy}
            />
            Имитировать ошибку сервера 500 (X-Demo-Fail: 1)
          </label>
        )}
      </header>

      {tasks.length === 0 ? (
        <section className="empty-state">
          <h2>В модуле нет заданий</h2>
        </section>
      ) : (
        <div className="workspace">
          <section className="sidebar">
            <p className="section-label">Содержание модуля</p>
            <TaskList
              tasks={tasks}
              selectedTaskId={selectedTask.id}
              confirmedAnswers={confirmedAnswers}
              onChoose={(id) => {
                setSelectedTaskId(id);
                setShowReview(false);
                resetActionError();
              }}
            />
            <div className="progress">
              <p>
                Подтверждено сервером: {tasks.length - unanswered.length} из {tasks.length}
              </p>
              <p>
                {unanswered.length > 0
                  ? `Не заполнены: ${missingNumbers}`
                  : "Все задания подтверждены"}
              </p>
            </div>
          </section>

          {attempt.status === "submitted" ? (
            <div>
              <AttemptReview
                tasks={tasks}
                answers={confirmedAnswers}
                editable={false}
                isBusy={isBusy}
                result={result}
                onClear={() => {}}
              />
              <div className="actions">
                <button
                  type="button"
                  className="action-button"
                  onClick={() => {
                    setAttempt(null);
                    setResult(null);
                    setDrafts({});
                    setShowReview(false);
                    resetActionError();
                  }}
                  disabled={isBusy}
                >
                  К списку модулей
                </button>
                <button
                  type="button"
                  className="action-button"
                  onClick={resetServerState}
                  disabled={isBusy}
                >
                  Сменить сервер
                </button>
              </div>
              {errorBanner}
            </div>
          ) : (
            <div>
              {showReview ? (
                <>
                  <AttemptReview
                    tasks={tasks}
                    answers={confirmedAnswers}
                    editable={true}
                    isBusy={isBusy}
                    result={null}
                    onClear={handleClear}
                  />
                  {errorBanner}
                </>
              ) : (
                <TaskCard
                  task={selectedTask}
                  draftAnswer={drafts[selectedTask.id]}
                  confirmedAnswer={findAnswer(confirmedAnswers, selectedTask.id)}
                  isBusy={isBusy}
                  actionState={actionState}
                  onChangeDraft={(answer) => {
                    setDrafts((prev) => ({ ...prev, [answer.taskId]: answer }));
                    if (actionState.status === "error") resetActionError();
                  }}
                  onSave={handleSave}
                  onClear={handleClear}
                  onRetry={retryAction}
                />
              )}

              <div className="actions">
                {showReview ? (
                  <button
                    type="button"
                    className="action-button"
                    onClick={() => setShowReview(false)}
                    disabled={isBusy}
                  >
                    Вернуться к заданиям
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="action-button"
                      onClick={() => {
                        setSelectedTaskId(tasks[safeIndex - 1].id);
                        resetActionError();
                      }}
                      disabled={safeIndex === 0 || isBusy}
                    >
                      Назад
                    </button>
                    <button
                      type="button"
                      className="action-button"
                      onClick={() => {
                        setSelectedTaskId(tasks[safeIndex + 1].id);
                        resetActionError();
                      }}
                      disabled={safeIndex === tasks.length - 1 || isBusy}
                    >
                      Далее
                    </button>
                    <button
                      type="button"
                      className="action-button"
                      onClick={() => setShowReview(true)}
                      disabled={isBusy}
                    >
                      Обзор ответов
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="action-button finish"
                  onClick={() =>
                    unanswered.length > 0 || hasUnsavedChanges
                      ? setShowWarning(true)
                      : handleSubmit()
                  }
                  disabled={isBusy}
                >
                  {isBusy ? "Отправка..." : "Завершить попытку"}
                </button>
              </div>

              {showWarning && (
                <div className="warning" role="alert">
                  <p>
                    {unanswered.length > 0 && `Не сохранены задания: ${missingNumbers}. `}
                    {hasUnsavedChanges && "Есть несохранённые изменения. "}
                    Завершить попытку?
                  </p>
                  <button
                    type="button"
                    className="action-button"
                    onClick={() => setShowWarning(false)}
                    disabled={isBusy}
                  >
                    Вернуться к заданиям
                  </button>
                  <button
                    type="button"
                    className="action-button finish"
                    onClick={handleSubmit}
                    disabled={isBusy}
                  >
                    Всё равно завершить
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  );
}