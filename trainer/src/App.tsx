import { useReducer, useState } from "react";
import type { Answer, TrainingSet } from "./domain";
import { countProgress, findTaskById, isAnswerFilled } from "./domain";
import {
  attemptReducer,
  createAttempt,
  findAnswer,
  getSyncStatus,
  getUnfilledTasks,
  getUnsavedTaskIds,
  isTaskAnswered,
} from "./attempt";
import type { SyncStatus } from "./attempt";
import type { Connection } from "./connection";
import type { Result, ServerAttempt, SetSummary } from "./server-model";
import type { ApiError } from "./api/trainerApi";
import {
  deleteAnswer,
  fetchAttempt,
  fetchAvailableSets,
  fetchResult,
  isUnauthorized,
  saveAnswer,
  setDemoFail,
  startAttempt,
  submitServerAttempt,
} from "./api/trainerApi";
import { ConnectForm } from "./components/ConnectForm";
import { ModuleList } from "./components/ModuleList";
import { TaskList } from "./components/TaskList";
import { TaskCard } from "./components/TaskCard";
import { AttemptReview } from "./components/AttemptReview";

type View = "task" | "overview";

type ActionError = { taskId: string | null; message: string };

const initialAttempt = createAttempt();

export default function App() {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [codeRejected, setCodeRejected] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [available, setAvailable] = useState<SetSummary[]>([]);

  const [pendingAttemptId, setPendingAttemptId] = useState<string | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);


  const [training, setTraining] = useState<TrainingSet | null>(null);

  const [confirmed, setConfirmed] = useState<ServerAttempt | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const [attempt, dispatch] = useReducer(attemptReducer, initialAttempt);

  const [selectedId, setSelectedId] = useState<string>("");
  const [view, setView] = useState<View>("task");
  const [choosingNew, setChoosingNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<ActionError | null>(null);
  const [failDemo, setFailDemo] = useState(false);


  function resetSession() {
    setConnection(null);
    setCodeRejected(false);
    setNewCode("");
    setAvailable([]);
    setPendingAttemptId(null);
    setResumeError(null);
    setTraining(null);
    setConfirmed(null);
    setResult(null);
    dispatch({ type: "restart" });
    setSelectedId("");
    setView("task");
    setChoosingNew(false);
    setActionError(null);
  }

  function reportError(error: ApiError, taskId: string | null) {
    if (isUnauthorized(error)) {
      setCodeRejected(true);
      return;
    }
    setActionError({ taskId, message: error.message });
  }

  async function openAttempt(
    conn: Connection,
    opened: ServerAttempt,
    title: string,
  ): Promise<ApiError | null> {
    if (opened.tasks === undefined) {
      return { kind: "invalid", message: "Сервер не прислал задания попытки." };
    }
    if (opened.status === "submitted") {
      const fetched = await fetchResult(conn, opened.id);
      if (!fetched.ok) return fetched.error;
      setResult(fetched.data);
    } else {
      setResult(null);
    }
    const nextTraining: TrainingSet = {
      id: opened.setId,
      title,
      tasks: opened.tasks,
    };
    setTraining(nextTraining);
    setConfirmed(opened);
    dispatch({
      type: "load",
      attempt: { status: opened.status, answers: opened.answers },
    });
    setSelectedId(nextTraining.tasks[0]?.id ?? "");
    setView("task");
    return null;
  }

  async function resumeAttempt(
    conn: Connection,
    attemptId: string,
    sets: SetSummary[],
  ) {
    setResumeError(null);
    const fetched = await fetchAttempt(conn, attemptId);
    let problem: ApiError | null = null;
    if (fetched.ok) {
      const title =
        sets.find((set) => set.id === fetched.data.setId)?.title ?? fetched.data.setId;
      problem = await openAttempt(conn, fetched.data, title);
    } else {
      problem = fetched.error;
    }
    if (problem === null) {
      setPendingAttemptId(null);
      return;
    }
    if (isUnauthorized(problem)) setCodeRejected(true);
    setResumeError(problem.message);
  }


  async function handleConnect(baseUrl: string, code: string) {
    if (busy) return;
    const conn: Connection = { baseUrl, code };
    setBusy(true);
    setConnectError(null);
    const fetched = await fetchAvailableSets(conn);
    if (!fetched.ok) {
      setBusy(false);
      setConnectError(
        isUnauthorized(fetched.error)
          ? "Сервер не принял код доступа (HTTP 401). Проверьте код."
          : fetched.error.message,
      );
      return;
    }
    resetSession();
    setConnection(conn);
    setAvailable(fetched.data.sets);
    setPendingAttemptId(fetched.data.currentAttemptId);
    if (fetched.data.currentAttemptId !== null) {
      await resumeAttempt(conn, fetched.data.currentAttemptId, fetched.data.sets);
    }
    setBusy(false);
  }

  async function handleRetryResume() {
    if (connection === null || pendingAttemptId === null || busy) return;
    setBusy(true);
    await resumeAttempt(connection, pendingAttemptId, available);
    setBusy(false);
  }

  function handleDisconnect() {
    resetSession();
    setConnectError(null);
  }

  function handleNewCode() {
    if (connection === null || newCode.trim() === "") return;
    setConnection({ ...connection, code: newCode.trim() });
    setNewCode("");
    setCodeRejected(false);
  }

  async function handleStart(summary: SetSummary) {
    if (connection === null || busy) return;
    setBusy(true);
    setActionError(null);
    const started = await startAttempt(connection, summary.id);
    if (!started.ok) {
      setBusy(false);
      reportError(started.error, null);
      return;
    }
    const problem = await openAttempt(connection, started.data, summary.title);
    setBusy(false);
    if (problem !== null) reportError(problem, null);
    else setChoosingNew(false);
  }

  function handleAnswer(answer: Answer) {
    dispatch({ type: "set-answer", answer });
  }

  async function handleSave(taskId: string) {
    if (connection === null || confirmed === null || busy) return;
    const answer = findAnswer(attempt.answers, taskId);
    if (answer === undefined || !isAnswerFilled(answer)) return;
    setBusy(true);
    setActionError(null);
    const saved = await saveAnswer(connection, confirmed.id, answer);
    setBusy(false);
    if (!saved.ok) {
      reportError(saved.error, taskId);
      return;
    }
    setConfirmed(saved.data);
  }

  async function handleClear(taskId: string) {
    if (connection === null || confirmed === null || busy) return;
    setActionError(null);
    if (findAnswer(confirmed.answers, taskId) !== undefined) {
      setBusy(true);
      const deleted = await deleteAnswer(connection, confirmed.id, taskId);
      setBusy(false);
      if (!deleted.ok) {
        reportError(deleted.error, taskId);
        return;
      }
      setConfirmed(deleted.data);
    }
    dispatch({ type: "clear-answer", taskId });
  }

  async function handleFinish() {
    if (connection === null || training === null || confirmed === null || busy) return;
    const unsaved = getUnsavedTaskIds(training, attempt.answers, confirmed.answers);
    if (unsaved.length > 0) {
      setActionError({
        taskId: null,
        message: `Есть несохранённые ответы: ${unsaved.join(", ")}. Сохраните или очистите их перед отправкой.`,
      });
      return;
    }
    const unfilled = getUnfilledTasks(training, attempt.answers);
    if (unfilled.length > 0) {
      const ids = unfilled.map((task) => task.id).join(", ");
      const confirmedByUser = window.confirm(
        `Не заполнены задания: ${ids}. Всё равно завершить попытку?`,
      );
      if (!confirmedByUser) return;
    }
    setBusy(true);
    setActionError(null);
    const submitted = await submitServerAttempt(connection, confirmed.id);
    setBusy(false);
    if (!submitted.ok) {
      reportError(submitted.error, null);
      return;
    }
    setResult(submitted.data);
    setConfirmed({ ...confirmed, status: "submitted" });
    dispatch({ type: "submit" });
  }


  const answers = attempt.answers;
  const confirmedAnswers = confirmed === null ? [] : confirmed.answers;

  function syncOf(taskId: string): SyncStatus {
    return getSyncStatus(
      findAnswer(answers, taskId),
      findAnswer(confirmedAnswers, taskId),
    );
  }

  function canClearTask(taskId: string): boolean {
    return (
      isTaskAnswered(answers, taskId) ||
      findAnswer(confirmedAnswers, taskId) !== undefined
    );
  }

  const globalError =
    actionError !== null && (actionError.taskId === null || view === "overview") ? (
      <p role="alert" className="error">
        {actionError.message}
      </p>
    ) : null;


  function renderAttempt(readySet: TrainingSet) {
    const tasks = readySet.tasks;

    if (tasks.length === 0) {
      return <p>В модуле пока нет заданий.</p>;
    }

    if (attempt.status === "submitted") {
      return (
        <>
          <AttemptReview
            set={readySet}
            answers={answers}
            result={result}
            editable={false}
            busy={busy}
            canClear={canClearTask}
            onClear={(taskId) => void handleClear(taskId)}
          />
          <button
            type="button"
            className="finish"
            disabled={busy}
            onClick={() => {
              setActionError(null);
              setChoosingNew(true);
            }}
          >
            Начать новую попытку
          </button>
          {globalError}
        </>
      );
    }

    const progress = countProgress(readySet, answers);
    const savedProgress = countProgress(readySet, confirmedAnswers);
    const unfilled = getUnfilledTasks(readySet, answers);
    const selected = findTaskById(readySet, selectedId);
    const index = tasks.findIndex((task) => task.id === selectedId);
    const prevTask = index > 0 ? tasks[index - 1] : undefined;
    const nextTask = index >= 0 ? tasks[index + 1] : undefined;

    return (
      <>
        <p>
          Заполнено: {progress.answered} из {progress.total}. Сохранено на сервере:{" "}
          {savedProgress.answered}.
        </p>
        <p>
          {unfilled.length === 0
            ? "Все задания заполнены."
            : `Не заполнены: ${unfilled.map((task) => task.id).join(", ")}`}
        </p>
        <p className="legend">✓ сохранено на сервере, ✎ не сохранено</p>
        <button
          type="button"
          className="view-toggle"
          onClick={() => setView(view === "task" ? "overview" : "task")}
        >
          {view === "task" ? "Обзор ответов" : "Вернуться к заданиям"}
        </button>
        {view === "overview" ? (
          <AttemptReview
            set={readySet}
            answers={answers}
            result={null}
            editable={true}
            busy={busy}
            canClear={canClearTask}
            onClear={(taskId) => void handleClear(taskId)}
          />
        ) : (
          <div className="layout">
            <TaskList
              tasks={tasks}
              selectedId={selectedId}
              syncOf={syncOf}
              onSelect={setSelectedId}
            />
            <div className="task-column">
              {selected ? (
                <TaskCard
                  task={selected}
                  answer={findAnswer(answers, selected.id)}
                  sync={syncOf(selected.id)}
                  canClear={canClearTask(selected.id)}
                  busy={busy}
                  error={
                    actionError !== null && actionError.taskId === selected.id
                      ? actionError.message
                      : null
                  }
                  onAnswer={handleAnswer}
                  onSave={() => void handleSave(selected.id)}
                  onClear={() => void handleClear(selected.id)}
                />
              ) : (
                <p>Задание не выбрано.</p>
              )}
              <div className="nav">
                <button
                  type="button"
                  disabled={prevTask === undefined}
                  onClick={() => prevTask && setSelectedId(prevTask.id)}
                >
                  Назад
                </button>
                <button
                  type="button"
                  disabled={nextTask === undefined}
                  onClick={() => nextTask && setSelectedId(nextTask.id)}
                >
                  Далее
                </button>
              </div>
            </div>
          </div>
        )}
        {globalError}
        <button
          type="button"
          className="finish"
          disabled={busy}
          onClick={() => void handleFinish()}
        >
          {busy ? "Отправка запроса…" : "Завершить попытку"}
        </button>
      </>
    );
  }

  function renderConnected(conn: Connection) {
    let body;
    if (confirmed !== null && training !== null && !choosingNew) {
      body = renderAttempt(training);
    } else if (pendingAttemptId !== null) {
      body = (
        <section>
          <p>На сервере есть текущая попытка: её нужно продолжить.</p>
          {resumeError === null ? (
            <p>Загрузка попытки…</p>
          ) : (
            <>
              <p role="alert" className="error">
                Не удалось прочитать попытку: {resumeError} Новую попытку начать нельзя,
                пока текущая не открыта.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRetryResume()}
              >
                Повторить
              </button>
            </>
          )}
        </section>
      );
    } else {
      body = (
        <>
          <ModuleList
            sets={available}
            busy={busy}
            onStart={(summary) => void handleStart(summary)}
          />
          {confirmed !== null && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setChoosingNew(false)}
            >
              Вернуться к результату
            </button>
          )}
          {globalError}
        </>
      );
    }

    return (
      <>
        <p className="server-line">
          Сервер: {conn.baseUrl}{" "}
          <button type="button" disabled={busy} onClick={handleDisconnect}>
            Сменить сервер
          </button>
        </p>
        {codeRejected && (
          <div role="alert" className="error">
            <p>
              Сервер не принял код доступа (HTTP 401). Введите код заново: введённые
              ответы остались на экране.
            </p>
            <label>
              Новый код доступа
              <input
                type="password"
                value={newCode}
                autoComplete="off"
                onChange={(event) => setNewCode(event.target.value)}
              />
            </label>{" "}
            <button
              type="button"
              disabled={newCode.trim() === ""}
              onClick={handleNewCode}
            >
              Обновить код
            </button>
          </div>
        )}
        {body}
      </>
    );
  }

  return (
    <main>
      <h1>
        {training !== null
          ? `${training.title} (заданий: ${training.tasks.length})`
          : "Тренажёр"}
      </h1>
      <label className="demo-fail">
        <input
          type="checkbox"
          checked={failDemo}
          onChange={(event) => {
            setDemoFail(event.target.checked);
            setFailDemo(event.target.checked);
          }}
        />{" "}
        Демо: имитировать ошибку сервера (заголовок X-Demo-Fail)
      </label>
      {connection === null ? (
        <ConnectForm
          busy={busy}
          error={connectError}
          onConnect={(baseUrl, code) => void handleConnect(baseUrl, code)}
        />
      ) : (
        renderConnected(connection)
      )}
    </main>
  );
}