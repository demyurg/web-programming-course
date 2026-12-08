import { useState } from "react";
import {
  Answer,
  ServerAttempt,
  AttemptResult,
  RequestState,
  ViewMode,
  AvailableSetSummary,
  findTaskById,
  calculateProgress,
  isAnswerFilled,
} from "./domain";
import { trainerApi, ApiConfig } from "./api/trainerApi";
import { ConnectionPanel } from "./components/connectionPanel";
import { SetSelector } from "./components/setSelector";
import { TaskList } from "./components/taskList";
import { TaskCard } from "./components/taskCard";
import { AttemptReview } from "./components/attemptReview";

const DEFAULT_API_URL = "http://localhost:3001";

export default function App() {
  const [activeConfig, setActiveConfig] = useState<ApiConfig | null>(null);
  const [availableSets, setAvailableSets] = useState<AvailableSetSummary[]>([]);
  const [attempt, setAttempt] = useState<ServerAttempt | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);

  const [connectState, setConnectState] = useState<RequestState>({ status: "idle" });
  const [actionState, setActionState] = useState<RequestState>({ status: "idle" });

  const [simulateFail, setSimulateFail] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>({ kind: "overview" });

  const resetSessionData = () => {
    setAvailableSets([]);
    setAttempt(null);
    setResult(null);
    setActionState({ status: "idle" });
    setViewMode({ kind: "overview" });
  };

  const handleConnect = async (rawUrl: string, rawCode: string) => {
    const trimmedUrl = rawUrl.trim();
    const trimmedCode = rawCode.trim();
    if (!trimmedUrl || !trimmedCode) {
      setConnectState({ status: "error", message: "Укажите адрес API и код доступа." });
      return;
    }

    resetSessionData();
    setActiveConfig(null);
    setConnectState({ status: "loading" });

    const nextConfig: ApiConfig = { baseUrl: trimmedUrl, accessCode: trimmedCode };

    try {
      const catalog = await trainerApi.getAvailableSets(nextConfig);
      setActiveConfig(nextConfig);
      setAvailableSets(catalog.sets);

      if (catalog.currentAttemptId) {
        try {
          const existingAttempt = await trainerApi.getAttempt(nextConfig, catalog.currentAttemptId);
          setAttempt(existingAttempt);

          if (existingAttempt.status === "submitted") {
            const existingResult = await trainerApi.getResult(nextConfig, existingAttempt.id);
            setResult(existingResult);
            setViewMode({ kind: "overview" });
          } else {
            const firstTaskId = existingAttempt.tasks[0]?.id;
            setViewMode(firstTaskId ? { kind: "task", taskId: firstTaskId } : { kind: "overview" });
          }
        } catch (attemptErr) {
          setConnectState({
            status: "error",
            message:
              attemptErr instanceof Error
                ? `Не удалось восстановить текущую попытку (${catalog.currentAttemptId}): ${attemptErr.message}`
                : "Не удалось прочитать текущую попытку с сервера.",
          });
          return;
        }
      }

      setConnectState({ status: "success" });
    } catch (err) {
      setConnectState({
        status: "error",
        message: err instanceof Error ? err.message : "Ошибка подключения к серверу API.",
      });
    }
  };

  const handleStartAttempt = async (setIdToStart: string) => {
    if (!activeConfig || !setIdToStart) return;
    setActionState({ status: "loading" });
    try {
      const createdAttempt = await trainerApi.createAttempt(activeConfig, setIdToStart);
      setAttempt(createdAttempt);
      setResult(null);

      if (createdAttempt.status === "submitted") {
        const res = await trainerApi.getResult(activeConfig, createdAttempt.id);
        setResult(res);
        setViewMode({ kind: "overview" });
      } else {
        const firstTaskId = createdAttempt.tasks[0]?.id;
        setViewMode(firstTaskId ? { kind: "task", taskId: firstTaskId } : { kind: "overview" });
      }
      setActionState({ status: "success" });
    } catch (err) {
      setActionState({
        status: "error",
        message: err instanceof Error ? err.message : "Не удалось запустить попытку",
      });
    }
  };

  const handleSaveAnswer = async (answer: Answer) => {
    if (!activeConfig || !attempt) return;
    setActionState({ status: "loading" });
    try {
      const updatedAttempt = await trainerApi.saveAnswer(
        activeConfig,
        attempt.id,
        answer,
        simulateFail
      );
      setAttempt(updatedAttempt);
      setActionState({ status: "success" });
    } catch (err) {
      setActionState({
        status: "error",
        message: err instanceof Error ? err.message : "Ошибка при сохранении ответа",
      });
    }
  };

  const handleClearAnswer = async (taskId: string) => {
    if (!activeConfig || !attempt) return;
    setActionState({ status: "loading" });
    try {
      const updatedAttempt = await trainerApi.deleteAnswer(
        activeConfig,
        attempt.id,
        taskId,
        simulateFail
      );
      setAttempt(updatedAttempt);
      setActionState({ status: "success" });
    } catch (err) {
      setActionState({
        status: "error",
        message: err instanceof Error ? err.message : "Ошибка при удалении ответа",
      });
    }
  };

  const handleFinalize = async () => {
    if (!activeConfig || !attempt) return;

    const uncompletedTitles = attempt.tasks
      .filter((t) => !isAnswerFilled(attempt.answers.find((a) => a.taskId === t.id)))
      .map((t) => `«${t.topic}»`);

    if (uncompletedTitles.length > 0) {
      const ok = window.confirm(
        `Остались незаполненные/неподтверждённые задания по темам: ${uncompletedTitles.join(", ")}.\nЗавершить попытку?`
      );
      if (!ok) return;
    }

    setActionState({ status: "loading" });
    try {
      const submitResult = await trainerApi.submitAttempt(activeConfig, attempt.id, simulateFail);
      setAttempt({ ...attempt, status: "submitted" });
      setResult(submitResult);
      setViewMode({ kind: "overview" });
      setActionState({ status: "success" });
    } catch (err) {
      setActionState({
        status: "error",
        message: err instanceof Error ? err.message : "Ошибка при завершении попытки",
      });
    }
  };

  const isActionLoading = actionState.status === "loading";
  return (
    <main style={{ padding: "20px", maxWidth: "880px", margin: "0 auto", fontFamily: "sans-serif" }}>
      <ConnectionPanel
        defaultUrl={DEFAULT_API_URL}
        connectState={connectState}
        onConnect={handleConnect}
      />

      {actionState.status === "error" && (
        <div
          style={{
            background: "#fff2f0",
            border: "1px solid #ffccc7",
            color: "#cf1322",
            padding: "10px",
            borderRadius: "4px",
            marginBottom: "15px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>⚠️ {actionState.message} (Введённый ответ сохранён, вы можете повторить действие)</span>
          <button type="button" onClick={() => setActionState({ status: "idle" })}>
            Скрыть
          </button>
        </div>
      )}

      {activeConfig && connectState.status === "success" && !attempt && (
        <SetSelector
          sets={availableSets}
          isLoading={isActionLoading}
          onStartAttempt={handleStartAttempt}
        />
      )}

      {activeConfig && attempt && (() => {
        const currentSetMeta = availableSets.find((s) => s.id === attempt.setId);
        const isSubmitted = attempt.status === "submitted";
        const progress = calculateProgress(
          { id: attempt.setId, title: currentSetMeta?.title ?? attempt.setId, tasks: attempt.tasks },
          attempt.answers
        );
        const currentTask =
          viewMode.kind === "task" ? findTaskById(attempt.tasks, viewMode.taskId) : undefined;
        const currentConfirmedAnswer = currentTask
          ? attempt.answers.find((a) => a.taskId === currentTask.id)
          : undefined;

        return (
          <div>
            <header style={{ marginBottom: "20px", borderBottom: "2px solid #eee", paddingBottom: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h1 style={{ margin: 0 }}>{currentSetMeta?.title ?? `Модуль ${attempt.setId}`}</h1>
                <label
                  style={{
                    fontSize: "0.85rem",
                    background: "#fff1f0",
                    padding: "4px 8px",
                    borderRadius: "4px",
                    border: "1px solid #ffa39e",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={simulateFail}
                    onChange={(e) => setSimulateFail(e.target.checked)}
                  />{" "}
                  Симулировать ошибку (X-Demo-Fail: 1)
                </label>
              </div>

              <p style={{ fontSize: "0.85rem", color: "#666", margin: "6px 0" }}>
                Сервер: <code>{activeConfig.baseUrl}</code> | Попытка: <code>{attempt.id}</code> | Статус:{" "}
                <strong>{attempt.status}</strong>
              </p>

              <div style={{ marginTop: "10px" }}>
                <progress value={progress.filled} max={progress.total} style={{ width: "100%", height: "18px" }} />
                <small>
                  Подтверждено сервером: {progress.filled} из {progress.total}
                </small>
              </div>
            </header>

            <div style={{ display: "grid", gridTemplateColumns: "250px 1fr", gap: "20px" }}>
              <div>
                <button
                  type="button"
                  onClick={() => setViewMode({ kind: "overview" })}
                  style={{
                    width: "100%",
                    padding: "0.5rem",
                    marginBottom: "10px",
                    textAlign: "left",
                    cursor: "pointer",
                    backgroundColor: viewMode.kind === "overview" ? "#d0d0d0" : "#f0f0f0",
                    fontWeight: viewMode.kind === "overview" ? "bold" : "normal",
                    border: "1px solid #aaa",
                    borderRadius: "4px",
                  }}
                >
                  📋 Обзор / Результат
                </button>

                <TaskList
                  tasks={attempt.tasks}
                  activeId={viewMode.kind === "task" ? viewMode.taskId : null}
                  answers={attempt.answers}
                  onSelect={(id) => {
                    setActionState({ status: "idle" });
                    setViewMode({ kind: "task", taskId: id });
                  }}
                />

                <div style={{ marginTop: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
                  {!isSubmitted ? (
                    <button
                      type="button"
                      disabled={isActionLoading}
                      onClick={handleFinalize}
                      style={{
                        width: "100%",
                        padding: "10px",
                        backgroundColor: isActionLoading ? "#ccc" : "#ff4d4f",
                        color: "#fff",
                        border: "none",
                        borderRadius: "4px",
                        cursor: isActionLoading ? "not-allowed" : "pointer",
                        fontWeight: "bold",
                      }}
                    >
                      {isActionLoading ? "Отправка..." : "Завершить попытку"}
                    </button>
                  ) : (
                    availableSets.length > 1 && (
                      <button
                        type="button"
                        disabled={isActionLoading}
                        onClick={() => {
                          setAttempt(null);
                          setResult(null);
                          setActionState({ status: "idle" });
                        }}
                        style={{
                          width: "100%",
                          padding: "10px",
                          backgroundColor: "#1890ff",
                          color: "#fff",
                          border: "none",
                          borderRadius: "4px",
                          cursor: isActionLoading ? "not-allowed" : "pointer",
                          fontWeight: "bold",
                        }}
                      >
                        Вернуться к выбору модуля
                      </button>
                    )
                  )}
                </div>
              </div>

              {viewMode.kind === "overview" ? (
                <AttemptReview
                  tasks={attempt.tasks}
                  confirmedAnswers={attempt.answers}
                  isSubmitted={isSubmitted}
                  result={result}
                  actionState={actionState}
                  onClearAnswer={handleClearAnswer}
                />
              ) : (
                currentTask && (
                  <TaskCard
                    task={currentTask}
                    confirmedAnswer={currentConfirmedAnswer}
                    isSubmitted={isSubmitted}
                    actionState={actionState}
                    onSaveAnswer={handleSaveAnswer}
                    onClearAnswer={handleClearAnswer}
                  />
                )
              )}
            </div>
          </div>
        );
      })()}
    </main>
  );
}
