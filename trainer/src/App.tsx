import { useCallback, useEffect, useReducer, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { Answer, Task } from "./domain.js";
import type {
  ApiConnection,
  AttemptResult,
  RequestState,
  ServerAttempt,
  SetSummary,
} from "./api.js";
import { ApiError, DEFAULT_API_BASE, api } from "./api.js";
import { attemptReducer, createInitialAttempt } from "./reducer.js";
import { clearAttemptRef, readAttemptRef, writeAttemptRef } from "./storage.js";
import type { SaveState } from "./types.js";
import { IDLE_SAVE, isAnswered } from "./types.js";
import { ErrorBanner } from "./components/ErrorBanner.js";
import { TaskList } from "./components/TaskList.js";
import { TaskCard } from "./components/TaskCard.js";
import { AttemptReview } from "./components/AttemptReview.js";

const CONN_STORAGE_KEY = "trainer-a6-connection";

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "Неизвестная ошибка";
}

function readSavedConnection(): ApiConnection | null {
  try {
    const raw = sessionStorage.getItem(CONN_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const obj = parsed as Record<string, unknown>;
    if (typeof obj.baseUrl === "string" && typeof obj.accessCode === "string") {
      return { baseUrl: obj.baseUrl, accessCode: obj.accessCode };
    }
    return null;
  } catch {
    return null;
  }
}

function writeSavedConnection(conn: ApiConnection | null): void {
  try {
    if (conn === null) {
      sessionStorage.removeItem(CONN_STORAGE_KEY);
    } else {
      sessionStorage.setItem(CONN_STORAGE_KEY, JSON.stringify(conn));
    }
  } catch {
    // игнорируем
  }
}

export function App() {
  const initialSavedConn = readSavedConnection();

  const [baseUrlInput, setBaseUrlInput] = useState(
    initialSavedConn?.baseUrl ?? DEFAULT_API_BASE,
  );
  const [accessCodeInput, setAccessCodeInput] = useState(
    initialSavedConn?.accessCode ?? "",
  );
  const [connection, setConnection] = useState<ApiConnection | null>(
    initialSavedConn,
  );
  const [showConnectForm, setShowConnectForm] = useState(
    initialSavedConn === null,
  );

  const [connectState, setConnectState] = useState<RequestState<SetSummary[]>>({
    status: "idle",
  });
  const [activeAttempt, setActiveAttempt] = useState<ServerAttempt | null>(
    null,
  );
  const [activeSetTitle, setActiveSetTitle] = useState<string | null>(null);
  const [attemptLoading, setAttemptLoading] = useState(false);
  const [attemptError, setAttemptError] = useState<string | null>(null);

  const [attempt, dispatch] = useReducer(
    attemptReducer,
    undefined,
    createInitialAttempt,
  );
  const [saveStates, setSaveStates] = useState<Record<string, SaveState>>({});
  const [submitRequest, setSubmitRequest] = useState<{
    status: "idle" | "loading" | "error";
    message?: string;
    canRetry?: boolean;
  }>({ status: "idle" });
  const [resultState, setResultState] = useState<RequestState<AttemptResult>>({
    status: "idle",
  });
  const [failNext, setFailNext] = useState(false);

  const tasks = activeAttempt?.tasks ?? [];
  const currentTask =
    attempt.status === "in-progress" ? tasks[attempt.currentIndex] : undefined;
  const currentAnswer = currentTask
    ? attempt.answers.find((a) => a.taskId === currentTask.id)
    : undefined;
  const currentSave: SaveState =
    currentTask !== undefined
      ? (saveStates[currentTask.id] ?? IDLE_SAVE)
      : IDLE_SAVE;

  const answeredCount = tasks.reduce(
    (count, task) =>
      count +
      (isAnswered(attempt.answers.find((a) => a.taskId === task.id)) ? 1 : 0),
    0,
  );
  const unansweredTasks = tasks.filter(
    (task) => !isAnswered(attempt.answers.find((a) => a.taskId === task.id)),
  );

  const applyServerAttempt = useCallback(
    async (
      conn: ApiConnection,
      serverAttempt: ServerAttempt,
      availableSets: SetSummary[],
    ) => {
      const matchedSet = availableSets.find(
        (s) => s.id === serverAttempt.setId,
      );
      setActiveSetTitle(matchedSet?.title ?? serverAttempt.setId);
      setActiveAttempt(serverAttempt);
      writeAttemptRef({
        baseUrl: conn.baseUrl,
        setId: serverAttempt.setId,
        attemptId: serverAttempt.id,
      });

      dispatch({ type: "reset" });
      const restoredSaves: Record<string, SaveState> = {};
      for (const ans of serverAttempt.answers) {
        dispatch({ type: "answerChanged", answer: ans });
        restoredSaves[ans.taskId] = {
          status: "saved",
          message: "Подтверждено сервером",
        };
      }
      setSaveStates(restoredSaves);

      if (serverAttempt.status === "submitted") {
        const res = await api.loadResult(conn, serverAttempt.id);
        dispatch({ type: "submitted" });
        setResultState({ status: "success", data: res });
      } else {
        setResultState({ status: "idle" });
      }
    },
    [],
  );

  const connectAndSync = useCallback(
    async (conn: ApiConnection, restoreAttempt: boolean) => {
      setConnectState({ status: "loading" });
      setAttemptError(null);
      try {
        const catalog = await api.loadAvailableSets(conn);
        setConnection(conn);
        writeSavedConnection(conn);
        setShowConnectForm(false);
        setConnectState({ status: "success", data: catalog.sets });

        const savedRef = restoreAttempt ? readAttemptRef(conn.baseUrl) : null;
        const targetAttemptId = restoreAttempt
          ? (catalog.currentAttemptId ?? savedRef?.attemptId ?? null)
          : null;

        if (targetAttemptId !== null) {
          setAttemptLoading(true);
          try {
            const loadedAttempt = await api.loadAttempt(conn, targetAttemptId);
            await applyServerAttempt(conn, loadedAttempt, catalog.sets);
          } catch (e) {
            if (e instanceof ApiError && e.status === 404) {
              clearAttemptRef();
            }
            setActiveAttempt(null);
            setAttemptError(
              `Не удалось загрузить текущую попытку (${errorMessage(e)}). Новая попытка автоматически не запускалась.`,
            );
          } finally {
            setAttemptLoading(false);
          }
        }
      } catch (e) {
        setConnectState({ status: "error", message: errorMessage(e) });
      }
    },
    [applyServerAttempt],
  );

  // Восстановление сессии после обновления страницы (F5)
  useEffect(() => {
    if (initialSavedConn !== null) {
      void connectAndSync(initialSavedConn, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnectSubmit = (event: FormEvent) => {
    event.preventDefault();
    const normalizedUrl = baseUrlInput.trim().replace(/\/+$/, "");
    const trimmedCode = accessCodeInput.trim();
    const isServerChanged =
      connection !== null &&
      connection.baseUrl.trim().replace(/\/+$/, "") !== normalizedUrl;

    if (isServerChanged) {
      clearAttemptRef();
      setActiveAttempt(null);
      setActiveSetTitle(null);
      setResultState({ status: "idle" });
      setSaveStates({});
      setSubmitRequest({ status: "idle" });
      dispatch({ type: "reset" });
    }

    void connectAndSync(
      { baseUrl: normalizedUrl, accessCode: trimmedCode },
      !isServerChanged,
    );
  };

  const handleSwitchServer = () => {
    clearAttemptRef();
    writeSavedConnection(null);
    setConnection(null);
    setAccessCodeInput("");
    setConnectState({ status: "idle" });
    setActiveAttempt(null);
    setActiveSetTitle(null);
    setAttemptError(null);
    setResultState({ status: "idle" });
    setSaveStates({});
    setSubmitRequest({ status: "idle" });
    dispatch({ type: "reset" });
    setShowConnectForm(true);
  };

  const handleStartModule = async (summary: SetSummary) => {
    if (connection === null) return;
    setAttemptLoading(true);
    setAttemptError(null);
    try {
      const created = await api.createAttempt(connection, summary.id);
      const sets =
        connectState.status === "success" ? connectState.data : [summary];
      await applyServerAttempt(connection, created, sets);
    } catch (e) {
      setAttemptError(`Не удалось начать модуль: ${errorMessage(e)}`);
    } finally {
      setAttemptLoading(false);
    }
  };

  const handleAnswerChange = (answer: Answer) => {
    dispatch({ type: "answerChanged", answer });
    setSaveStates((s) => ({ ...s, [answer.taskId]: IDLE_SAVE }));
  };

  const consumeFail = (): boolean => {
    const value = failNext;
    setFailNext(false);
    return value;
  };

  const handleSave = async (task: Task) => {
    if (connection === null || activeAttempt === null) return;
    const answer = attempt.answers.find((a) => a.taskId === task.id);
    if (!isAnswered(answer) || answer === undefined) {
      setSaveStates((s) => ({
        ...s,
        [task.id]: {
          status: "error",
          message: "Введите непустой ответ перед сохранением",
        },
      }));
      return;
    }

    const fail = consumeFail();
    setSaveStates((s) => ({ ...s, [task.id]: { status: "saving" } }));
    try {
      await api.saveAnswer(connection, activeAttempt.id, answer, fail);
      setSaveStates((s) => ({
        ...s,
        [task.id]: {
          status: "saved",
          message: "Сервер подтвердил сохранение (PUT)",
        },
      }));
    } catch (e) {
      setSaveStates((s) => ({
        ...s,
        [task.id]: { status: "error", message: errorMessage(e) },
      }));
    }
  };

  const handleClear = async (task: Task) => {
    if (connection === null || activeAttempt === null) return;
    const fail = consumeFail();
    setSaveStates((s) => ({ ...s, [task.id]: { status: "saving" } }));
    try {
      await api.clearAnswer(connection, activeAttempt.id, task.id, fail);
      dispatch({ type: "answerRemoved", taskId: task.id });
      setSaveStates((s) => ({
        ...s,
        [task.id]: {
          status: "saved",
          message: "Сервер очистил ответ (DELETE)",
        },
      }));
    } catch (e) {
      setSaveStates((s) => ({
        ...s,
        [task.id]: { status: "error", message: errorMessage(e) },
      }));
    }
  };

  const handleSubmit = async () => {
    if (connection === null || activeAttempt === null) return;
    const fail = consumeFail();
    setSubmitRequest({ status: "loading" });
    try {
      let data: AttemptResult;
      try {
        data = await api.submit(connection, activeAttempt.id, fail);
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          data = await api.loadResult(connection, activeAttempt.id);
        } else {
          throw e;
        }
      }
      writeAttemptRef({
        baseUrl: connection.baseUrl,
        setId: activeAttempt.setId,
        attemptId: activeAttempt.id,
      });
      dispatch({ type: "submitted" });
      setResultState({ status: "success", data });
      setSubmitRequest({ status: "idle" });
    } catch (e) {
      setSubmitRequest({
        status: "error",
        message: errorMessage(e),
        canRetry: true,
      });
    }
  };

  const handleFinishClick = () => {
    if (unansweredTasks.length > 0) {
      const ok = window.confirm(
        `Не заполнены задания: ${unansweredTasks.map((t) => t.id).join(", ")}.\n` +
          "Пропущенные ответы получат 0 баллов. Всё равно завершить попытку?",
      );
      if (!ok) return;
    }
    void handleSubmit();
  };

  const handleBackToModules = () => {
    clearAttemptRef();
    setActiveAttempt(null);
    setActiveSetTitle(null);
    setAttemptError(null);
    setResultState({ status: "idle" });
    setSubmitRequest({ status: "idle" });
    setSaveStates({});
    dispatch({ type: "reset" });
    if (connection !== null) {
      void connectAndSync(connection, false);
    }
  };

  // --- Выбор экрана ---
  let content: ReactNode;

  if (showConnectForm || connection === null) {
    content = (
      <form className="set-preview" onSubmit={handleConnectSubmit}>
        <h2>Подключение к серверу тренажёра</h2>
        <div className="task-form">
          <label className="task-form-legend" htmlFor="api-base-url">
            Адрес API
          </label>
          <input
            id="api-base-url"
            type="text"
            className="task-form-textarea"
            style={{ minHeight: "auto" }}
            value={baseUrlInput}
            onChange={(e) => setBaseUrlInput(e.target.value)}
            required
          />
        </div>
        <div className="task-form">
          <label className="task-form-legend" htmlFor="api-access-code">
            Код доступа
          </label>
          <input
            id="api-access-code"
            type="text"
            className="task-form-textarea"
            style={{ minHeight: "auto" }}
            placeholder="Например, DEMO-A6"
            value={accessCodeInput}
            onChange={(e) => setAccessCodeInput(e.target.value)}
            required
          />
        </div>
        {connectState.status === "error" && (
          <ErrorBanner message={connectState.message} />
        )}
        <div className="save-row">
          <button
            type="submit"
            className="review-restart"
            disabled={connectState.status === "loading"}
          >
            {connectState.status === "loading"
              ? "Подключение…"
              : "Подключиться"}
          </button>
          {connection !== null && (
            <button
              type="button"
              className="nav-button"
              onClick={() => setShowConnectForm(false)}
            >
              Отмена
            </button>
          )}
        </div>
      </form>
    );
  } else if (attemptLoading) {
    content = <p className="screen-note">Загрузка попытки…</p>;
  } else if (resultState.status === "success") {
    content = (
      <AttemptReview
        tasks={tasks}
        answers={attempt.answers}
        result={resultState.data}
        onRestart={handleBackToModules}
      />
    );
  } else if (activeAttempt !== null) {
    content = (
      <div className="app-layout">
        <TaskList
          tasks={tasks}
          answers={attempt.answers}
          saveStates={saveStates}
          currentIndex={attempt.currentIndex}
          onSelect={(index) => dispatch({ type: "moved", index })}
        />
        <div className="app-main">
          {currentTask !== undefined ? (
            <>
              <TaskCard
                task={currentTask}
                answer={currentAnswer}
                onChange={handleAnswerChange}
              />
              <div className="save-row">
                <button
                  type="button"
                  className="nav-button"
                  disabled={
                    !isAnswered(currentAnswer) ||
                    currentSave.status === "saving" ||
                    submitRequest.status === "loading"
                  }
                  onClick={() => void handleSave(currentTask)}
                >
                  Сохранить ответ
                </button>
                <button
                  type="button"
                  className="nav-button"
                  disabled={
                    (currentAnswer === undefined &&
                      currentSave.status !== "error") ||
                    currentSave.status === "saving" ||
                    submitRequest.status === "loading"
                  }
                  onClick={() => void handleClear(currentTask)}
                >
                  Очистить
                </button>
                <span className={`save-status save-${currentSave.status}`}>
                  {currentSave.status === "saving" && "Сохранение…"}
                  {currentSave.status === "saved" &&
                    `✓ ${currentSave.message ?? ""}`}
                  {currentSave.status === "error" &&
                    `⚠ ${currentSave.message ?? ""}`}
                </span>
                {currentSave.status === "error" && (
                  <button
                    type="button"
                    className="error-button"
                    onClick={() => void handleSave(currentTask)}
                  >
                    Повторить
                  </button>
                )}
              </div>
              <nav className="navigation" aria-label="Навигация по заданиям">
                <button
                  type="button"
                  className="nav-button"
                  disabled={attempt.currentIndex === 0}
                  onClick={() =>
                    dispatch({
                      type: "moved",
                      index: Math.max(attempt.currentIndex - 1, 0),
                    })
                  }
                >
                  ← Назад
                </button>
                <span className="nav-counter">
                  {attempt.currentIndex + 1} / {tasks.length} · заполнено{" "}
                  {answeredCount}
                </span>
                {attempt.currentIndex === tasks.length - 1 ? (
                  <button
                    type="button"
                    className="nav-button nav-button-finish"
                    disabled={submitRequest.status === "loading"}
                    onClick={handleFinishClick}
                  >
                    {submitRequest.status === "loading"
                      ? "Отправка…"
                      : "Завершить"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="nav-button"
                    onClick={() =>
                      dispatch({
                        type: "moved",
                        index: Math.min(
                          attempt.currentIndex + 1,
                          tasks.length - 1,
                        ),
                      })
                    }
                  >
                    Далее →
                  </button>
                )}
              </nav>
              {submitRequest.status === "error" && (
                <ErrorBanner
                  message={`Завершение не выполнено: ${submitRequest.message ?? ""}`}
                  onRetry={
                    submitRequest.canRetry
                      ? () => void handleSubmit()
                      : undefined
                  }
                  onDismiss={() => setSubmitRequest({ status: "idle" })}
                />
              )}
              <label className="fail-row">
                <input
                  type="checkbox"
                  checked={failNext}
                  onChange={(e) => setFailNext(e.target.checked)}
                />
                Симулировать ошибку сервера: следующий запрос с X-Demo-Fail: 1
              </label>
            </>
          ) : (
            <p className="screen-note">Задание не найдено.</p>
          )}
        </div>
      </div>
    );
  } else if (connectState.status === "success") {
    const sets = connectState.data;
    content = (
      <div className="set-preview">
        <h2>Доступные модули</h2>
        {attemptError !== null && (
          <ErrorBanner
            message={attemptError}
            onDismiss={() => setAttemptError(null)}
          />
        )}
        {sets.length === 0 ? (
          <p className="screen-note">Нет доступных модулей для этого кода.</p>
        ) : (
          <ul className="set-list" style={{ maxWidth: "100%" }}>
            {sets.map((s) => (
              <li key={s.id} className="review-item">
                <p className="review-item-question">{s.title}</p>
                <p className="module-count">Заданий: {s.taskCount}</p>
                <div className="save-row">
                  <button
                    type="button"
                    className="review-restart"
                    onClick={() => void handleStartModule(s)}
                  >
                    Начать модуль
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  } else if (connectState.status === "loading") {
    content = <p className="screen-note">Загрузка списка модулей…</p>;
  } else {
    content = (
      <ErrorBanner
        message={
          connectState.status === "error"
            ? connectState.message
            : "Не удалось загрузить список модулей"
        }
        onRetry={() => void connectAndSync(connection, true)}
      />
    );
  }

  return (
    <div className="app">
      <header className="module-header">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1 className="module-title">{activeSetTitle ?? "Тренажёр"}</h1>
            <p className="module-count">
              {connection !== null
                ? `Сервер: ${connection.baseUrl}`
                : "Не подключено"}
              {activeAttempt !== null ? ` · Попытка: ${activeAttempt.id}` : ""}
            </p>
          </div>
          {connection !== null && (
            <button
              type="button"
              className="nav-button"
              onClick={handleSwitchServer}
            >
              Сменить сервер
            </button>
          )}
        </div>
      </header>
      {content}
    </div>
  );
}
