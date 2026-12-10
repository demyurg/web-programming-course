import { useEffect, useState } from "react";
import type { TrainingSet } from "./domain";
import { ApiError } from "./api/http";
import { createAttempt, fetchAttempt, fetchResult, loadTrainingSet } from "./api/trainerApi";
import type { AttemptResult, ServerAttempt } from "./api/types";
import { clearSavedAttemptId, readSavedAttemptId, saveAttemptId } from "./attemptStorage";
import { useRequest } from "./useRequest";
import ErrorNotice from "./components/ErrorNotice";
import Session from "./Session";
import "./App.css";

type Stage =
  | { name: "loading" }
  | { name: "start"; set: TrainingSet; note: string | null }
  | { name: "session"; set: TrainingSet; attempt: ServerAttempt; result: AttemptResult | null };

export default function App() {
  const request = useRequest();
  const [stage, setStage] = useState<Stage>({ name: "loading" });

  // Загрузка модуля и попытка восстановить подтверждённую попытку по сохранённому attemptId.
  async function bootstrap(): Promise<void> {
    const set = await loadTrainingSet();
    const savedId = readSavedAttemptId();
    if (savedId === null) {
      setStage({
        name: "start",
        set,
        note: "Подтверждённую попытку восстановить нельзя: сохранённого идентификатора нет.",
      });
      return;
    }
    let attempt: ServerAttempt;
    try {
      attempt = await fetchAttempt(savedId);
    } catch (error) {
      if (error instanceof ApiError && error.kind === "http" && error.status === 404) {
        clearSavedAttemptId();
        setStage({
          name: "start",
          set,
          note: "Подтверждённую попытку восстановить нельзя: сервер её больше не находит (возможно, он был перезапущен).",
        });
        return;
      }
      throw error; // сеть или 5xx: идентификатор сохраняем, пользователь повторит
    }
    if (attempt.setId !== set.id) {
      clearSavedAttemptId();
      setStage({
        name: "start",
        set,
        note: "Подтверждённую попытку восстановить нельзя: она относится к другому модулю.",
      });
      return;
    }
    const result = attempt.status === "submitted" ? await fetchResult(attempt.id) : null;
    setStage({ name: "session", set, attempt, result });
  }

  useEffect(() => {
    void request.run(bootstrap);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function startAttempt(set: TrainingSet) {
    void request.run(async () => {
      const attempt = await createAttempt(set.id);
      saveAttemptId(attempt.id);
      setStage({ name: "session", set, attempt, result: null });
    });
  }

  const title = stage.name === "loading" ? "Тренажёр" : stage.set.title;

  return (
    <main className="app">
      <h1>{title}</h1>

      <p className="request-status" aria-live="polite">
        {request.busy ? "Запрос к серверу…" : ""}
      </p>
      <ErrorNotice problem={request.problem} busy={request.busy} onDismiss={request.dismiss} />

      {stage.name === "loading" && !request.busy && request.problem === null && <p>Загрузка…</p>}

      {stage.name === "start" && (
        <section className="card">
          {stage.note !== null && <p className="note">{stage.note}</p>}
          <p>Модуль загружен: заданий — {stage.set.tasks.length}.</p>
          <button
            type="button"
            className="primary"
            onClick={() => startAttempt(stage.set)}
            disabled={request.busy}
          >
            Начать попытку
          </button>
        </section>
      )}

      {stage.name === "session" && (
        <Session
          key={stage.attempt.id}
          set={stage.set}
          attemptId={stage.attempt.id}
          initial={stage.attempt}
          initialResult={stage.result}
          request={request}
          onRestart={() => startAttempt(stage.set)}
        />
      )}
    </main>
  );
}
