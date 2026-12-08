import { useReducer, useEffect } from "react";
import { getProgress, type Answer, type TrainingSet } from "./model/domain";
import { attemptReducer, initialState } from "./model/attempt";
import { trainerApi, type ApiConfig } from "./api/trainerApi";
import { ConnectScreen } from "./components/ConnectScreen";
import { TaskList } from "./components/TaskList";
import { TaskCard } from "./components/TaskCard";
import { AttemptReview } from "./components/AttemptReview";
import { AttemptResult } from "./components/AttemptResult";

const SESSION_KEY = "trainer_a6_connection";

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function App() {
  const [state, dispatch] = useReducer(attemptReducer, initialState);

  const apiConfig: ApiConfig = {
    baseUrl: state.apiUrl,
    accessCode: state.accessCode,
  };

  // Восстанавливаем подключение и подтверждённую попытку после обновления страницы
  useEffect(() => {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as { apiUrl?: string; accessCode?: string };
      if (saved.apiUrl && saved.accessCode) {
        dispatch({
          type: "connectionUpdated",
          apiUrl: saved.apiUrl,
          accessCode: saved.accessCode,
        });
        void connectWith({ baseUrl: saved.apiUrl, accessCode: saved.accessCode });
      }
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function connectWith(config: ApiConfig) {
    dispatch({ type: "setLoading", loading: true });
    dispatch({ type: "setError", error: null });
    try {
      const catalog = await trainerApi.getAvailableSets(config);
      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ apiUrl: config.baseUrl, accessCode: config.accessCode })
      );

      // Если сервер вернул указатель на текущую попытку, восстанавливаем её
      if (catalog.currentAttemptId) {
        const attempt = await trainerApi.getAttempt(config, catalog.currentAttemptId);
        const setInfo = catalog.sets.find((s) => s.id === attempt.setId);
        const answersMap = attempt.answers.reduce<Record<string, Answer>>(
          (acc, ans) => ({ ...acc, [ans.taskId]: ans }),
          {}
        );

        let result = null;
        if (attempt.status === "submitted") {
          result = await trainerApi.getAttemptResult(config, attempt.id);
        }

        dispatch({
          type: "attemptLoaded",
          attemptId: attempt.id,
          setTitle: setInfo?.title || attempt.setId,
          tasks: attempt.tasks ?? [],
          answers: answersMap,
          status: attempt.status,
          result,
        });
        return;
      }

      dispatch({ type: "catalogLoaded", sets: catalog.sets });
    } catch (e: unknown) {
      dispatch({
        type: "setError",
        error: getErrorMessage(e, "Ошибка подключения к серверу"),
      });
    }
  }

  async function handleSelectSet(setId: string) {
    dispatch({ type: "setLoading", loading: true });
    dispatch({ type: "setError", error: null });
    try {
      const attempt = await trainerApi.createAttempt(apiConfig, setId);
      const setInfo = state.availableSets.find((s) => s.id === attempt.setId);
      const answersMap = attempt.answers.reduce<Record<string, Answer>>(
        (acc, ans) => ({ ...acc, [ans.taskId]: ans }),
        {}
      );
      dispatch({
        type: "attemptLoaded",
        attemptId: attempt.id,
        setTitle: setInfo?.title || attempt.setId,
        tasks: attempt.tasks ?? [],
        answers: answersMap,
        status: attempt.status,
      });
    } catch (e: unknown) {
      dispatch({
        type: "setError",
        error: getErrorMessage(e, "Не удалось запустить модуль"),
      });
    }
  }

  async function syncAnswer(attemptId: string, taskId: string, value: Answer | null) {
    if (value === null || (value.kind === "short-text" && value.text.trim() === "")) {
      await trainerApi.deleteAnswer(apiConfig, attemptId, taskId);
    } else {
      await trainerApi.saveAnswer(apiConfig, attemptId, value);
    }
    dispatch({ type: "answerSynced", taskId, value });
  }

  async function handleAnswer(answer: Answer) {
    if (!state.attemptId) return;
    dispatch({ type: "answerChanged", answer });
    dispatch({ type: "setLoading", loading: true });
    try {
      await syncAnswer(state.attemptId, answer.taskId, answer);
    } catch (e: unknown) {
      const msg = getErrorMessage(e, "Сбой сети");
      dispatch({
        type: "setError",
        error: `Не удалось сохранить ответ (${msg}). Введённый ответ сохранён в форме — повторите отправку.`,
      });
    }
  }

  async function handleDelete(taskId: string) {
    if (!state.attemptId) return;
    dispatch({ type: "answerDeleted", taskId });
    dispatch({ type: "setLoading", loading: true });
    try {
      await syncAnswer(state.attemptId, taskId, null);
    } catch (e: unknown) {
      const msg = getErrorMessage(e, "Сбой сети");
      dispatch({
        type: "setError",
        error: `Не удалось удалить ответ (${msg}). Повторите попытку.`,
      });
    }
  }

  async function handleRetrySync(): Promise<boolean> {
    if (!state.attemptId) return false;
    dispatch({ type: "setLoading", loading: true });
    dispatch({ type: "setError", error: null });
    try {
      for (const [taskId, value] of Object.entries(state.pendingAnswers)) {
        await syncAnswer(state.attemptId, taskId, value);
      }
      return true;
    } catch (e: unknown) {
      const msg = getErrorMessage(e, "Сбой сети");
      dispatch({
        type: "setError",
        error: `Повторная отправка не удалась: ${msg}`,
      });
      return false;
    }
  }

  async function handleSubmit() {
    if (!state.attemptId) return;
    if (Object.keys(state.pendingAnswers).length > 0) {
      const synced = await handleRetrySync();
      if (!synced) return;
    }
    dispatch({ type: "setLoading", loading: true });
    try {
      const result = await trainerApi.submitAttempt(apiConfig, state.attemptId);
      dispatch({ type: "submitted", result });
    } catch (e: unknown) {
      const msg = getErrorMessage(e, "Сбой сети");
      dispatch({ type: "setError", error: `Ошибка завершения попытки: ${msg}` });
    }
  }

  function handleDisconnect() {
    sessionStorage.removeItem(SESSION_KEY);
    dispatch({ type: "disconnect" });
  }

  if (state.view === "connect" || state.view === "select-set") {
    return (
      <ConnectScreen
        apiUrl={state.apiUrl}
        accessCode={state.accessCode}
        sets={state.availableSets}
        step={state.view}
        loading={state.loading}
        error={state.error}
        onChangeApiUrl={(apiUrl) =>
          dispatch({ type: "connectionUpdated", apiUrl, accessCode: state.accessCode })
        }
        onChangeAccessCode={(accessCode) =>
          dispatch({ type: "connectionUpdated", apiUrl: state.apiUrl, accessCode })
        }
        onConnect={() => void connectWith(apiConfig)}
        onSelectSet={(setId) => void handleSelectSet(setId)}
        onResetConnection={handleDisconnect}
      />
    );
  }

  const activeSet: TrainingSet = {
    id: state.attemptId || "active",
    title: state.selectedSetTitle,
    tasks: state.tasks,
  };

  if (state.view === "result" && state.result) {
    return (
      <AttemptResult
        trainingSet={activeSet}
        result={state.result}
        onRestart={handleDisconnect}
      />
    );
  }

  if (state.view === "overview") {
    return (
      <AttemptReview
        trainingSet={activeSet}
        state={state}
        onBack={() => dispatch({ type: "viewChanged", view: "task" })}
        onDelete={(taskId) => void handleDelete(taskId)}
        onFinish={() => void handleSubmit()}
        onRetrySync={() => void handleRetrySync()}
      />
    );
  }

  const currentTask = state.tasks[state.currentIndex];
  const pendingCount = Object.keys(state.pendingAnswers).length;
  const progress = getProgress(activeSet, Object.values(state.answers));

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>{state.selectedSetTitle}</h1>
        <button type="button" className="btn-secondary" onClick={handleDisconnect}>
          Сменить сервер
        </button>
      </div>

      {(state.error || pendingCount > 0) && (
        <div
          role="alert"
          style={{
            background: "#f8d7da",
            color: "#721c24",
            padding: "10px",
            marginBottom: "15px",
            borderRadius: "4px",
          }}
        >
          <div>{state.error || `Есть неподтверждённые изменения (${pendingCount} шт.).`}</div>
          <div style={{ marginTop: "8px", display: "flex", gap: "10px" }}>
            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => void handleRetrySync()}
                disabled={state.loading}
              >
                Повторить отправку ({pendingCount})
              </button>
            )}
            {state.error && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => dispatch({ type: "setError", error: null })}
              >
                Скрыть
              </button>
            )}
          </div>
        </div>
      )}

      {state.loading && <p style={{ color: "blue" }}>Синхронизация с сервером...</p>}

      <p>
        Заполнено: {progress.filled} / {progress.total}
      </p>

      {currentTask && (
        <div style={{ display: "flex", gap: "20px" }}>
          <div style={{ width: "200px" }}>
            <TaskList
              tasks={state.tasks}
              currentIndex={state.currentIndex}
              answers={state.answers}
              pendingAnswers={state.pendingAnswers}
              onSelect={(i) => dispatch({ type: "moved", index: i })}
            />
          </div>

          <div style={{ flex: 1 }}>
            <TaskCard
              task={currentTask}
              answer={state.answers[currentTask.id]}
              onChange={(answer) => void handleAnswer(answer)}
              onDelete={() => void handleDelete(currentTask.id)}
            />
            <div style={{ marginTop: "20px", display: "flex", gap: "10px" }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => dispatch({ type: "moved", index: state.currentIndex - 1 })}
                disabled={state.currentIndex === 0}
              >
                Назад
              </button>
              {state.currentIndex < state.tasks.length - 1 ? (
                <button
                  type="button"
                  onClick={() => dispatch({ type: "moved", index: state.currentIndex + 1 })}
                >
                  Далее
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => dispatch({ type: "viewChanged", view: "overview" })}
                >
                  К обзору
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}