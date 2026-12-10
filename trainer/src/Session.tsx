import { useReducer, useRef, useState } from "react";
import {
  computeProgress,
  findAnswer,
  getMissingTasks,
  getTaskById,
  type Answer,
  type TrainingSet,
} from "./domain";
import { reduceAttempt, type Attempt, type AttemptAction } from "./attempt";
import { getUnsyncedTaskIds, planSync, restoreAttempt, syncStateOf, type SyncState } from "./sync";
import { removeAnswer, saveAnswer, submitAttempt } from "./api/trainerApi";
import { API_BASE, simulateSaveFailure, type ApiConnection } from "./api/http";
import type { AttemptResult, ServerAttempt } from "./api/types";
import type { RequestControls } from "./useRequest";
import TaskList from "./components/TaskList";
import TaskCard from "./components/TaskCard";
import AttemptReview from "./components/AttemptReview";
import ResultView from "./components/ResultView";

type View = "tasks" | "overview";

type SessionProps = {
  set: TrainingSet;
  attemptId: string;
  initial: ServerAttempt;
  initialResult: AttemptResult | null;
  request: RequestControls;
  connection: ApiConnection;
};

export default function Session({
  set,
  attemptId,
  initial,
  initialResult,
  request,
  connection,
}: SessionProps) {
  // ЛОКАЛЬНОЕ состояние: то, что пользователь ввёл. Правила — чистые функции из attempt.ts.
  const [attempt, dispatch] = useReducer(
    (current: Attempt, action: AttemptAction) => reduceAttempt(set, current, action),
    initial,
    (start) => restoreAttempt(set, start.status, start.answers),
  );
  // СЕРВЕРНОЕ состояние: последнее, что подтвердил сервер.
  const [confirmedAnswers, setConfirmedAnswers] = useState<Answer[]>(initial.answers);
  const [result, setResult] = useState<AttemptResult | null>(initialResult);
  // Детали экрана.
  const [selectedId, setSelectedId] = useState<string>(set.tasks[0]?.id ?? "");
  const [view, setView] = useState<View>("tasks");
  const demoFailureRef = useRef(false);
  const [demoArmed, setDemoArmed] = useState(false);
  const isLocalDemo = connection.base === API_BASE || connection.base === "http://127.0.0.1:3001";

  function armDemoFailure() {
    demoFailureRef.current = true;
    setDemoArmed(true);
  }

  // Свежие значения для операций, которые повторяются позже (кнопка «Повторить»).
  const attemptRef = useRef(attempt);
  attemptRef.current = attempt;
  const confirmedRef = useRef(confirmedAnswers);

  const { busy } = request;
  const answers = attempt.answers;
  const selectedTask = getTaskById(set, selectedId);
  const selectedIndex = set.tasks.findIndex((task) => task.id === selectedId);

  const states: Record<string, SyncState> = {};
  for (const task of set.tasks) states[task.id] = syncStateOf(task.id, answers, confirmedAnswers);

  const progress = computeProgress(set, answers);
  const confirmedProgress = computeProgress(set, confirmedAnswers);
  const missing = getMissingTasks(set, answers);
  const numbersOf = (ids: string[]) =>
    ids.map((id) => set.tasks.findIndex((task) => task.id === id) + 1).join(", ");
  const missingNumbers = numbersOf(missing.map((task) => task.id));

  // Одно и то же действие применяем сразу к ссылке, чтобы повтор запроса видел актуальный ввод.
  function commit(action: AttemptAction) {
    attemptRef.current = reduceAttempt(set, attemptRef.current, action);
    dispatch(action);
  }

  function acceptConfirmed(serverAttempt: ServerAttempt) {
    confirmedRef.current = serverAttempt.answers;
    setConfirmedAnswers(serverAttempt.answers);
  }

  // Приводит сервер к локальному ответу на задание: PUT, DELETE или ничего.
  async function syncTask(taskId: string): Promise<void> {
    const plan = planSync(taskId, attemptRef.current.answers, confirmedRef.current);
    if (plan.type === "none") return;
    if (plan.type === "put" && demoFailureRef.current) {
      demoFailureRef.current = false;
      setDemoArmed(false);
      simulateSaveFailure(connection);
    }
    const confirmed =
      plan.type === "put"
        ? await saveAnswer(connection, attemptId, plan.answer)
        : await removeAnswer(connection, attemptId, plan.taskId);
    acceptConfirmed(confirmed);
  }

  function syncNow(taskId: string) {
    void request.run(() => syncTask(taskId));
  }

  function handleChange(answer: Answer) {
    commit({ type: "answer", answer });
    // Выбор варианта — законченный ответ, сохраняем сразу. Текст сохраняется кнопкой.
    if (answer.kind === "single-choice") syncNow(answer.taskId);
  }

  function handleClear(taskId: string) {
    commit({ type: "clear", taskId });
    syncNow(taskId);
  }

  function goTo(index: number) {
    const target = set.tasks[index];
    if (target !== undefined) setSelectedId(target.id);
  }

  function handleOpenFromOverview(taskId: string) {
    setSelectedId(taskId);
    setView("tasks");
  }

  function handleFinish() {
    const unsynced = getUnsyncedTaskIds(set, attemptRef.current.answers, confirmedRef.current);
    if (unsynced.length > 0) {
      request.fail(
        `Не сохранены на сервере ответы: ${numbersOf(unsynced)}. Сохраните их или очистите, потом завершайте.`,
      );
      return;
    }
    if (missing.length > 0) {
      const confirmed = window.confirm(`Не заполнены задания: ${missingNumbers}. Завершить попытку?`);
      if (!confirmed) return;
    }
    void request.run(async () => {
      const serverResult = await submitAttempt(connection, attemptId);
      setResult(serverResult);
      commit({ type: "finish" });
    });
  }

  if (attempt.status === "submitted") {
    return (
      <>
        <AttemptReview
          tasks={set.tasks}
          answers={answers}
          states={states}
          editable={false}
          busy={busy}
          onOpen={handleOpenFromOverview}
          onClear={handleClear}
        />
        {result !== null && <ResultView result={result} tasks={set.tasks} />}

      </>
    );
  }

  return (
    <>
      <p className="meta">Попытка {attemptId}</p>
      <div className="progress-panel">
        <p aria-live="polite">
          Заполнено {progress.answered} из {progress.total}. Подтверждено сервером:{" "}
          {confirmedProgress.answered}
        </p>
        <progress value={progress.answered} max={progress.total} />
        <p className="missing" aria-live="polite">
          {missing.length === 0 ? "Все задания заполнены." : `Не заполнены: ${missingNumbers}`}
        </p>
      </div>

      {isLocalDemo && (
        <div className="nav">
          <button type="button" onClick={armDemoFailure} disabled={busy || demoArmed}>
            Сбой следующего сохранения (500)
          </button>
          {demoArmed && <p role="status">Следующее сохранение вызовет ошибку 500.</p>}
        </div>
      )}

      <div className="view-switch">
        <button type="button" aria-pressed={view === "tasks"} onClick={() => setView("tasks")}>
          Задания
        </button>
        <button type="button" aria-pressed={view === "overview"} onClick={() => setView("overview")}>
          Обзор ответов
        </button>
      </div>

      {view === "overview" ? (
        <>
          <AttemptReview
            tasks={set.tasks}
            answers={answers}
            states={states}
            editable={true}
            busy={busy}
            onOpen={handleOpenFromOverview}
            onClear={handleClear}
          />
          <div className="nav">
            <button type="button" className="primary" onClick={handleFinish} disabled={busy}>
              Завершить
            </button>
          </div>
        </>
      ) : (
        <div className="layout">
          <TaskList tasks={set.tasks} states={states} selectedId={selectedId} onSelect={setSelectedId} />

          <div>
            {selectedTask !== undefined ? (
              <TaskCard
                key={selectedTask.id}
                task={selectedTask}
                answer={findAnswer(answers, selectedTask.id)}
                syncState={states[selectedTask.id] ?? "empty"}
                canClear={
                  findAnswer(answers, selectedTask.id) !== undefined ||
                  findAnswer(confirmedAnswers, selectedTask.id) !== undefined
                }
                busy={busy}
                onChange={handleChange}
                onSave={() => syncNow(selectedTask.id)}
                onClear={() => handleClear(selectedTask.id)}
              />
            ) : (
              <p>Выберите задание из списка.</p>
            )}

            <div className="nav">
              <button type="button" onClick={() => goTo(selectedIndex - 1)} disabled={selectedIndex <= 0}>
                Назад
              </button>
              <button
                type="button"
                onClick={() => goTo(selectedIndex + 1)}
                disabled={selectedIndex >= set.tasks.length - 1}
              >
                Далее
              </button>
              <button type="button" className="primary" onClick={handleFinish} disabled={busy}>
                Завершить
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
