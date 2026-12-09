import { useReducer, useEffect, useState, useCallback } from "react";
import type {
  Answer,
  Task,
  SetSummary,
  RequestState,
  Attempt,
} from "./model/domain";
import { reducer } from "./model/reducer";
import {
  createInitialState,
  getAnswer,
  answeredCount,
  getMissingTasks,
  canFinish,
} from "./model/attempt";
import { saveDraft, clearDraft } from "./model/storage";
import { fetchAvailableSets, fetchSet } from "./api/sets";
import {
  createAttempt,
  saveAnswer,
  deleteAnswer,
  submitAttempt,
  fetchResult,
  fetchAttempt,
} from "./api/attempts";
import {
  DEFAULT_SERVER_URL,
  setApiConnection,
  describeError,
} from "./api/http";
import {
  getFault,
  setFault,
  subscribeFault,
  type FaultConfig,
} from "./api/fault";
import { ConnectScreen } from "./components/ConnectScreen";
import { ModuleCatalog } from "./components/ModuleCatalog";
import { TaskList } from "./components/TaskList";
import { TaskCard } from "./components/TaskCard";
import { Progress } from "./components/Progress";
import { AttemptReview } from "./components/AttemptReview";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { StorageWarning } from "./components/StorageWarning";
import { NetworkStatus } from "./components/NetworkStatus";
import { DraftRestoredNotice } from "./components/DraftRestoredNotice";
import { FaultSimulator } from "./components/FaultSimulator";

const SESSION_CONN_KEY = "trainer-a6-connection";

interface SavedConnection {
  serverUrl: string;
  accessCode: string;
}

function loadSavedConnection(): SavedConnection | null {
  try {
    const raw = sessionStorage.getItem(SESSION_CONN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedConnection>;
    if (
      typeof parsed.serverUrl === "string" &&
      parsed.serverUrl.trim() &&
      typeof parsed.accessCode === "string" &&
      parsed.accessCode.trim()
    ) {
      return {
        serverUrl: parsed.serverUrl.trim(),
        accessCode: parsed.accessCode.trim(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function persistConnection(conn: SavedConnection | null): void {
  try {
    if (conn) {
      sessionStorage.setItem(SESSION_CONN_KEY, JSON.stringify(conn));
    } else {
      sessionStorage.removeItem(SESSION_CONN_KEY);
    }
  } catch {
    // ignore
  }
}

type ScreenStage = "connect" | "catalog" | "attempt";
type AppMode = "task" | "review";

export default function App() {
  const initialConn = loadSavedConnection();
  if (initialConn) {
    setApiConnection(initialConn.serverUrl, initialConn.accessCode);
  }

  const [state, dispatch] = useReducer(reducer, undefined, createInitialState);
  const [stage, setStage] = useState<ScreenStage>("connect");
  const [serverUrl, setServerUrl] = useState<string>(
    initialConn?.serverUrl ?? DEFAULT_SERVER_URL,
  );
  const [accessCode, setAccessCode] = useState<string>(
    initialConn?.accessCode ?? "",
  );
  const [availableSets, setAvailableSets] = useState<readonly SetSummary[]>([]);
  const [activeSetTitle, setActiveSetTitle] = useState<string>("");
  const [tasks, setTasks] = useState<readonly Task[]>([]);

  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [pointerError, setPointerError] = useState<{
    attemptId: string;
    message: string;
  } | null>(null);
  const [isStartingModule, setIsStartingModule] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [mode, setMode] = useState<AppMode>("task");
  const [showWarning, setShowWarning] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [answerRequest, setAnswerRequest] = useState<RequestState>({
    status: "idle",
  });
  const [submitRequest, setSubmitRequest] = useState<RequestState>({
    status: "idle",
  });
  const [draftRestored, setDraftRestored] = useState(false);
  const [fault, setFaultState] = useState<FaultConfig>(() => getFault());

  useEffect(() => {
    return subscribeFault(setFaultState);
  }, []);

  const hydrateAttempt = useCallback(
    async (
      attempt: Attempt,
      setsList: readonly SetSummary[],
      restored: boolean,
    ) => {
      let attemptTasks = attempt.tasks;
      if (!attemptTasks || attemptTasks.length === 0) {
        const fullSet = await fetchSet(attempt.setId);
        attemptTasks = fullSet.tasks;
      }

      const foundSummary = setsList.find((s) => s.id === attempt.setId);
      setActiveSetTitle(foundSummary?.title ?? attempt.setId);
      setTasks(attemptTasks);
      dispatch({ type: "attemptLoaded", attempt });
      setDraftRestored(restored);
      setMode("task");
      setStage("attempt");

      if (attempt.status !== "in-progress") {
        try {
          const result = await fetchResult(attempt.id);
          dispatch({
            type: "resultLoaded",
            status: result.status,
            score: result.score,
          });
        } catch {
          // Если результат ещё не доступен — оставляем статус попытки
        }
      }
    },
    [],
  );

  const restoreAttemptById = useCallback(
    async (attemptId: string, setsList: readonly SetSummary[]) => {
      setIsConnecting(true);
      setPointerError(null);
      try {
        const attempt = await fetchAttempt(attemptId);
        await hydrateAttempt(attempt, setsList, true);
      } catch (error) {
        // По контракту A6: если попытку по указателю прочитать не удалось,
        // показываем ошибку и не выдаём новую попытку за продолжение прежней.
        setPointerError({
          attemptId,
          message: describeError(
            error,
            "Не удалось загрузить подтверждённую попытку по указателю сервера.",
          ),
        });
      } finally {
        setIsConnecting(false);
      }
    },
    [hydrateAttempt],
  );

  const connectWithCredentials = useCallback(
    async (nextUrl: string, nextCode: string) => {
      const normalizedUrl = nextUrl.trim();
      const normalizedCode = nextCode.trim();

      // При смене сервера или кода полностью сбрасываем состояние прежней сессии
      dispatch({ type: "reset" });
      setTasks([]);
      setActiveSetTitle("");
      setAvailableSets([]);
      setPointerError(null);
      setStartError(null);
      setConnectError(null);
      setAnswerRequest({ status: "idle" });
      setSubmitRequest({ status: "idle" });
      setDraftRestored(false);

      setApiConnection(normalizedUrl, normalizedCode);
      setServerUrl(normalizedUrl);
      setAccessCode(normalizedCode);

      setIsConnecting(true);
      try {
        const catalog = await fetchAvailableSets();
        persistConnection({
          serverUrl: normalizedUrl,
          accessCode: normalizedCode,
        });
        setAvailableSets(catalog.sets);

        if (catalog.currentAttemptId) {
          await restoreAttemptById(catalog.currentAttemptId, catalog.sets);
        } else {
          setStage("catalog");
        }
      } catch (error) {
        setConnectError(
          describeError(error, "Не удалось подключиться к серверу тренажёра."),
        );
        setStage("connect");
      } finally {
        setIsConnecting(false);
      }
    },
    [restoreAttemptById],
  );

  // Автоматическое восстановление сессии при обновлении страницы (F5)
  useEffect(() => {
    const saved = loadSavedConnection();
    if (saved) {
      void connectWithCredentials(saved.serverUrl, saved.accessCode);
    }
  }, [connectWithCredentials]);

  // Синхронизация локального черновика с изоляцией по серверу и коду
  useEffect(() => {
    if (state.attemptId && tasks.length > 0) {
      const setId =
        availableSets.find((s) => s.title === activeSetTitle)?.id ?? "active";
      const result = saveDraft(serverUrl, accessCode, {
        version: 1,
        setId,
        attemptId: state.attemptId,
        currentIndex: state.currentIndex,
        answers: state.answers,
        status: state.status,
        score: state.score,
      });
      if (!result.success) {
        setStorageError(result.error || "Ошибка сохранения черновика");
      } else {
        setStorageError(null);
      }
    }
  }, [
    state,
    serverUrl,
    accessCode,
    tasks.length,
    availableSets,
    activeSetTitle,
  ]);

  const handleDisconnect = () => {
    persistConnection(null);
    dispatch({ type: "reset" });
    setTasks([]);
    setAvailableSets([]);
    setActiveSetTitle("");
    setPointerError(null);
    setConnectError(null);
    setStartError(null);
    setDraftRestored(false);
    setStage("connect");
  };

  const handleStartModule = async (setId: string) => {
    setIsStartingModule(true);
    setStartError(null);
    try {
      const attempt = await createAttempt(setId);
      await hydrateAttempt(attempt, availableSets, false);
    } catch (error) {
      setStartError(
        describeError(error, "Не удалось начать попытку выбранного модуля."),
      );
    } finally {
      setIsStartingModule(false);
    }
  };

  const currentTask: Task | undefined = tasks[state.currentIndex];
  const currentAnswer = currentTask
    ? getAnswer(state.answers, currentTask.id)
    : undefined;
  const count = answeredCount(tasks, state.answers);
  const missing = getMissingTasks(tasks, state.answers);
  const finished = canFinish(tasks, state.answers);

  const goTo = useCallback(
    (index: number) => {
      if (state.status !== "in-progress") return;
      dispatch({ type: "moved", index, tasksLength: tasks.length });
      setMode("task");
    },
    [state.status, tasks.length],
  );

  const goNext = () => goTo(state.currentIndex + 1);
  const goPrev = () => goTo(state.currentIndex - 1);
  const openReview = () => {
    if (state.status !== "in-progress") return;
    setMode("review");
  };

  const handleAnswer = async (answer: Answer) => {
    if (!state.attemptId || state.status !== "in-progress") return;
    setAnswerRequest({ status: "loading" });
    try {
      await saveAnswer(state.attemptId, answer);
      dispatch({ type: "answerSaved", answer });
      setAnswerRequest({ status: "success" });
    } catch (error) {
      setAnswerRequest({
        status: "error",
        message: describeError(error, "Ошибка сохранения ответа"),
      });
      // Сохраняем локально, чтобы введённый текст не пропал при сбое
      dispatch({ type: "answerChanged", answer });
    }
  };

  const handleRemove = async (taskId: string) => {
    if (!state.attemptId || state.status !== "in-progress") return;
    setAnswerRequest({ status: "loading" });
    try {
      await deleteAnswer(state.attemptId, taskId);
      dispatch({ type: "answerDeleted", taskId });
      setAnswerRequest({ status: "success" });
    } catch (error) {
      setAnswerRequest({
        status: "error",
        message: describeError(error, "Ошибка удаления ответа"),
      });
      dispatch({ type: "answerRemoved", taskId });
    }
  };

  const handleSubmit = async () => {
    if (!state.attemptId || state.status !== "in-progress") return;
    setSubmitRequest({ status: "loading" });
    try {
      const result = await submitAttempt(state.attemptId);
      dispatch({ type: "attemptSubmitted" });
      dispatch({
        type: "resultLoaded",
        status: result.status,
        score: result.score,
      });
      setSubmitRequest({ status: "success" });
    } catch (error) {
      setSubmitRequest({
        status: "error",
        message: describeError(error, "Ошибка завершения попытки"),
      });
    }
  };

  const requestFinish = () => {
    if (finished) {
      void handleSubmit();
    } else {
      setShowWarning(true);
    }
  };

  const confirmFinish = () => {
    setShowWarning(false);
    void handleSubmit();
  };

  const cancelFinish = () => setShowWarning(false);

  const returnToCatalog = () => {
    const setId = availableSets.find((s) => s.title === activeSetTitle)?.id;
    if (setId) {
      clearDraft(serverUrl, accessCode, setId);
    }
    dispatch({ type: "reset" });
    setTasks([]);
    setActiveSetTitle("");
    setAnswerRequest({ status: "idle" });
    setSubmitRequest({ status: "idle" });
    setDraftRestored(false);
    setStage("catalog");
  };

  // 1. Ошибка восстановления попытки по указателю currentAttemptId
  if (pointerError) {
    return (
      <main style={{ maxWidth: "720px", margin: "0 auto", padding: "1rem" }}>
        <header>
          <h1>Тренажёр</h1>
        </header>
        <div
          role="alert"
          style={{
            padding: "1rem",
            background: "#ffebee",
            border: "1px solid #c62828",
            borderRadius: "8px",
            marginTop: "1rem",
          }}
        >
          <h2 style={{ marginTop: 0 }}>Не удалось восстановить попытку</h2>
          <p>{pointerError.message}</p>
          <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
            <button
              type="button"
              onClick={() =>
                void restoreAttemptById(pointerError.attemptId, availableSets)
              }
              disabled={isConnecting}
              style={{ padding: "0.5rem 1rem" }}
            >
              Повторить загрузку попытки
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={isConnecting}
              style={{ padding: "0.5rem 1rem" }}
            >
              Сменить сервер или код
            </button>
          </div>
        </div>
      </main>
    );
  }

  // 2. Экран подключения
  if (stage === "connect") {
    return (
      <main style={{ maxWidth: "720px", margin: "0 auto", padding: "1rem" }}>
        <header>
          <h1>Учебный тренажёр</h1>
        </header>
        <ConnectScreen
          initialServerUrl={serverUrl}
          initialAccessCode={accessCode}
          isLoading={isConnecting}
          error={connectError}
          onConnect={(url, code) => void connectWithCredentials(url, code)}
        />
      </main>
    );
  }

  // 3. Каталог доступных модулей
  if (stage === "catalog") {
    return (
      <main style={{ maxWidth: "720px", margin: "0 auto", padding: "1rem" }}>
        <header>
          <h1>Учебный тренажёр</h1>
        </header>
        <ModuleCatalog
          sets={availableSets}
          isStarting={isStartingModule}
          error={startError}
          onStart={(setId) => void handleStartModule(setId)}
          onChangeConnection={handleDisconnect}
        />
      </main>
    );
  }

  // 4. Финальный экран попытки
  if (state.status === "submitted" || state.status === "pending-review") {
    return (
      <main style={{ maxWidth: "720px", margin: "0 auto", padding: "1rem" }}>
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "1rem",
            flexWrap: "wrap",
          }}
        >
          <h1>
            {activeSetTitle} —{" "}
            {state.status === "pending-review"
              ? "Ожидает проверки"
              : "Завершено"}
          </h1>
          <button
            type="button"
            onClick={handleDisconnect}
            style={{ padding: "0.35rem 0.75rem" }}
          >
            Сменить сервер или код
          </button>
        </header>
        <AttemptReview
          tasks={tasks}
          answers={state.answers}
          readonly
          score={state.score}
          status={state.status}
        />
        <div style={{ marginTop: "1rem" }}>
          <button
            type="button"
            onClick={returnToCatalog}
            style={{ padding: "0.5rem 1rem" }}
          >
            К списку модулей
          </button>
        </div>
      </main>
    );
  }

  // 5. Основной экран прохождения попытки
  return (
    <main style={{ maxWidth: "720px", margin: "0 auto", padding: "1rem" }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "1rem",
          flexWrap: "wrap",
        }}
      >
        <h1>
          {activeSetTitle}{" "}
          <span style={{ fontWeight: "normal", fontSize: "0.7em" }}>
            ({tasks.length})
          </span>
        </h1>
        <button
          type="button"
          onClick={handleDisconnect}
          style={{ padding: "0.35rem 0.75rem" }}
        >
          Сменить сервер или код
        </button>
      </header>

      <FaultSimulator
        config={fault}
        onChange={(next) => {
          setFault(next);
          setFaultState(next);
        }}
      />

      {storageError && <StorageWarning error={storageError} />}
      {draftRestored && (
        <DraftRestoredNotice onDismiss={() => setDraftRestored(false)} />
      )}
      {answerRequest.status === "error" && (
        <NetworkStatus
          message={answerRequest.message || "Ошибка сохранения"}
          onRetry={() => {
            if (currentTask && currentAnswer) void handleAnswer(currentAnswer);
          }}
        />
      )}
      {submitRequest.status === "error" && (
        <NetworkStatus
          message={submitRequest.message || "Ошибка завершения"}
          onRetry={() => void handleSubmit()}
        />
      )}

      <Progress answered={count} total={tasks.length} missing={missing} />

      <TaskList
        tasks={tasks}
        currentIndex={state.currentIndex}
        answers={state.answers}
        onSelect={goTo}
      />

      {mode === "review" ? (
        <AttemptReview
          tasks={tasks}
          answers={state.answers}
          readonly={false}
          onGoTo={goTo}
          onRemove={(taskId) => void handleRemove(taskId)}
          onFinish={requestFinish}
          isSubmitting={submitRequest.status === "loading"}
        />
      ) : currentTask ? (
        <TaskCard
          task={currentTask}
          answer={currentAnswer}
          onAnswer={(ans) => void handleAnswer(ans)}
          onRemove={() => void handleRemove(currentTask.id)}
          onPrev={goPrev}
          onNext={goNext}
          onReview={openReview}
          onFinish={requestFinish}
          isFirst={state.currentIndex === 0}
          isLast={state.currentIndex === tasks.length - 1}
          isSubmitting={submitRequest.status === "loading"}
        />
      ) : null}

      {showWarning && (
        <ConfirmDialog
          missing={missing}
          onConfirm={confirmFinish}
          onCancel={cancelFinish}
        />
      )}
    </main>
  );
}
