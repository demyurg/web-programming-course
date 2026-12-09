import { useEffect, useReducer, useRef, useState } from "react";
import {
  ApiError,
  createAttempt,
  deleteAnswer,
  getAttempt,
  getAvailableSets,
  getResult,
  putAnswer,
  submitAttempt,
  type Connection,
  type ServerAttempt,
  type SetInfo,
} from "./api/trainerApi";
import { AttemptReview } from "./components/AttemptReview";
import { ConnectionForm } from "./components/ConnectionForm";
import { TaskCard } from "./components/TaskCard";
import { TaskList } from "./components/TaskList";
import {
  answersEqual,
  applyAttemptAction,
  countProgress,
  createAttemptState,
  getAnswer,
  isAnswered,
  replaceAnswer,
  type AttemptResult,
  type FormEvent,
} from "./domain";

const CONNECTION_KEY = "trainer.a6.connection";

function readConnection(): Connection | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem(CONNECTION_KEY) ?? "null");
    if (typeof stored?.apiUrl === "string" && typeof stored?.accessCode === "string") {
      return stored;
    }
  } catch {
    // Без хранилища после F5 можно подключиться вручную.
  }
  return null;
}

function rememberConnection(connection: Connection | null) {
  try {
    if (connection) {
      sessionStorage.setItem(CONNECTION_KEY, JSON.stringify(connection));
    } else {
      sessionStorage.removeItem(CONNECTION_KEY);
    }
  } catch {
    // Данные попытки остаются на сервере.
  }
}

export default function App() {
  const [initialConnection] = useState(readConnection);
  const [connection, setConnection] = useState<Connection>(
    initialConnection ?? { apiUrl: "http://localhost:3001", accessCode: "" }
  );
  const [sets, setSets] = useState<SetInfo[] | null>(null);
  const [serverAttempt, setServerAttempt] = useState<ServerAttempt | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [attempt, dispatch] = useReducer(
    applyAttemptAction,
    createAttemptState()
  );
  const [busy, setBusy] = useState(initialConnection !== null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [demoFail, setDemoFail] = useState(false);
  const retryRef = useRef<(() => void) | null>(null);

  const tasks = serverAttempt?.tasks ?? [];
  const attemptId = serverAttempt?.id;
  const confirmedAnswers = serverAttempt?.answers ?? [];
  const trainingSet = serverAttempt && {
    id: serverAttempt.setId,
    title: sets?.find((item) => item.id === serverAttempt.setId)?.title ?? serverAttempt.setId,
    tasks,
  };
  const currentTask = tasks[attempt.currentIndex];
  const progress = trainingSet
    ? countProgress(trainingSet, attempt.answers)
    : { filled: 0, total: 0 };
  const skipped = tasks.filter(
    (task) => !isAnswered(getAnswer(attempt.answers, task.id))
  );
  const submitted = attempt.status === "submitted";

  function clearNotice() {
    setError(null);
    setInfo(null);
    retryRef.current = null;
  }

  async function run(action: (fail: boolean) => Promise<void>, fail = false) {
    setBusy(true);
    clearNotice();
    retryRef.current = () => {
      setDemoFail(false);
      void run(action, false);
    };

    try {
      await action(fail);
      retryRef.current = null;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        rememberConnection(null);
        setConnection((previous) => ({ ...previous, accessCode: "" }));
        setSets(null);
        setDemoFail(false);
        retryRef.current = null;
      }
      setError(err instanceof Error ? err.message : "Неизвестная ошибка");
    } finally {
      setBusy(false);
    }
  }

  function resetAttempt() {
    setServerAttempt(null);
    setResult(null);
    setDemoFail(false);
    dispatch({ type: "reset" });
  }

  function openAttempt(saved: ServerAttempt, savedResult: AttemptResult | null) {
    let answers = saved.answers;
    if (saved.id === serverAttempt?.id && saved.status === "in-progress") {
      // При повторном вводе кода оставляем черновики только этой попытки.
      for (const draft of attempt.answers) {
        if (!answersEqual(draft, getAnswer(serverAttempt.answers, draft.taskId))) {
          answers = replaceAnswer(answers, draft);
        }
      }
    }
    setServerAttempt(saved);
    setResult(savedResult);
    dispatch({ type: "restored", answers, status: saved.status });
  }

  async function connect(next: Connection) {
    const catalog = await getAvailableSets(next);
    if (catalog.currentAttemptId !== null) {
      try {
        const saved = await getAttempt(next, catalog.currentAttemptId);
        if (saved.id !== catalog.currentAttemptId) {
          throw new Error("Сервер вернул другую попытку.");
        }
        const savedResult = saved.status === "submitted" ? await getResult(next, saved.id) : null;
        openAttempt(saved, savedResult);
        setInfo("Восстановлена подтверждённая попытка " + saved.id);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) throw err;
        const message = err instanceof Error ? err.message : "Неизвестная ошибка";
        throw new Error("Не удалось восстановить текущую попытку: " + message);
      }
    } else {
      resetAttempt();
    }
    setSets(catalog.sets);
    rememberConnection(next);
  }

  useEffect(() => {
    if (initialConnection) void run(() => connect(initialConnection));
  }, [initialConnection]);

  function changeConnection(next: Connection) {
    clearNotice();
    if (next.apiUrl !== connection.apiUrl) {
      rememberConnection(null);
      resetAttempt();
    }
    setConnection(next);
  }

  function disconnect() {
    clearNotice();
    resetAttempt();
    rememberConnection(null);
    setSets(null);
    setConnection({ ...connection, accessCode: "" });
  }

  function handleFormEvent(event: FormEvent) {
    clearNotice();
    if (event.type === "choose-option") {
      dispatch({
        type: "answer-changed",
        answer: {
          taskId: event.taskId,
          kind: "single-choice",
          optionId: event.optionId,
        },
      });
      return;
    }

    dispatch({
      type: "answer-changed",
      answer: {
        taskId: event.taskId,
        kind: "short-text",
        text: event.text,
      },
    });
  }

  function saveCurrent() {
    if (!attemptId || !currentTask) {
      return;
    }

    const answer = getAnswer(attempt.answers, currentTask.id);
    if (!isAnswered(answer)) {
      clearNotice();
      setError("Сначала заполните ответ.");
      return;
    }

    void run(async (fail) => {
      const saved = await putAnswer(connection, attemptId, answer, fail);
      setServerAttempt(saved);
      setInfo("Сервер подтвердил сохранение ответа " + currentTask.id);
    }, demoFail);
  }

  function clearTask(taskId: string) {
    if (!attemptId) {
      return;
    }

    void run(async (fail) => {
      const saved = await deleteAnswer(connection, attemptId, taskId, fail);
      setServerAttempt(saved);
      dispatch({ type: "answer-cleared", taskId });
      setInfo("Сервер подтвердил очистку ответа " + taskId);
    }, demoFail);
  }

  function goTo(index: number) {
    clearNotice();
    dispatch({
      type: "moved",
      index,
      taskCount: tasks.length,
    });
  }

  function finish() {
    if (!attemptId) {
      return;
    }

    const unsaved = attempt.answers.find((answer) => {
      const saved = getAnswer(confirmedAnswers, answer.taskId);
      return (saved !== undefined || isAnswered(answer)) && !answersEqual(answer, saved);
    });
    if (unsaved) {
      clearNotice();
      setError("Сохраните или очистите ответ " + unsaved.taskId + " перед завершением.");
      return;
    }
    if (skipped.length > 0) {
      const ids = skipped.map((task) => task.id).join(", ");
      const ok = confirm("Есть незаполненные задания: " + ids + ". Завершить?");
      if (!ok) {
        return;
      }
    }

    void run(async (fail) => {
      const savedResult = await submitAttempt(connection, attemptId, fail);
      dispatch({ type: "submitted" });
      setResult(savedResult);
      setInfo("Попытка отправлена. Оценку считает сервер.");
    }, demoFail);
  }

  function startModule(setId: string) {
    void run(async () => {
      const saved = await createAttempt(connection, setId);
      if (saved.setId !== setId) throw new Error("Сервер вернул другой модуль.");
      openAttempt(saved, null);
    });
  }

  const notice = (
    <>
      {busy ? <p role="status">Ожидаем ответ сервера…</p> : null}
      {info ? <p role="status">{info}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      {error && retryRef.current ? (
        <button type="button" onClick={() => retryRef.current?.()} disabled={busy}>
          Повторить запрос
        </button>
      ) : null}
    </>
  );
  const changeButton = (
    <button type="button" onClick={disconnect} disabled={busy}>Сменить подключение</button>
  );

  if (sets === null) {
    return (
      <main>
        <h1>Подключение к тренажёру</h1>
        <ConnectionForm
          connection={connection}
          busy={busy}
          onChange={changeConnection}
          onConnect={(next) => {
            setConnection(next);
            void run(() => connect(next));
          }}
        />
        {notice}
      </main>
    );
  }

  if (!trainingSet) {
    return (
      <main>
        <h1>Доступные модули</h1>
        {sets.length === 0 ? <p>Нет доступных модулей.</p> : null}
        {sets.map((set) => (
          <button key={set.id} type="button" disabled={busy} onClick={() => startModule(set.id)}>
            Начать: {set.title}. Заданий: {set.taskCount}
          </button>
        ))}
        {notice}
        {changeButton}
      </main>
    );
  }

  return (
    <main>
      <h1>
        {trainingSet.title}. Заданий: {trainingSet.tasks.length}
      </h1>
      <p>Попытка: {attemptId ?? "нет"}</p>
      <p>
        Прогресс: {progress.filled} из {progress.total}
      </p>
      <p>
        Незаполненные:
        {skipped.length === 0
          ? " нет"
          : " " + skipped.map((task) => task.id).join(", ")}
      </p>
      <p>Статус попытки: {attempt.status}</p>
      {notice}
      <label>
        <input
          type="checkbox"
          checked={demoFail}
          disabled={busy || submitted}
          onChange={(event) => setDemoFail(event.target.checked)}
        />
        Учебная ошибка 500 (заголовок X-Demo-Fail)
      </label>
      <TaskList
        tasks={tasks}
        currentTaskId={currentTask?.id}
        disabled={busy}
        onSelect={(taskId) => {
          const index = tasks.findIndex((task) => task.id === taskId);
          if (index >= 0) {
            goTo(index);
          }
        }}
      />
      {currentTask ? (
        <TaskCard
          task={currentTask}
          answer={getAnswer(attempt.answers, currentTask.id)}
          disabled={submitted || busy}
          onFormEvent={handleFormEvent}
        />
      ) : (
        <p>Нет выбранного задания.</p>
      )}
      {currentTask ? <p>Задание {attempt.currentIndex + 1} из {tasks.length}</p> : null}
      {!submitted && currentTask ? (
        <button type="button" onClick={saveCurrent} disabled={busy}>
          Сохранить ответ
        </button>
      ) : null}
      {!submitted && currentTask ? (
        <button
          type="button"
          onClick={() => clearTask(currentTask.id)}
          disabled={busy}
        >
          Очистить ответ в карточке
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => goTo(attempt.currentIndex - 1)}
        disabled={busy || attempt.currentIndex === 0}
      >
        Назад
      </button>
      <button
        type="button"
        onClick={() => goTo(attempt.currentIndex + 1)}
        disabled={busy || attempt.currentIndex + 1 >= tasks.length}
      >
        Далее
      </button>
      {!submitted ? (
        <button type="button" onClick={finish} disabled={busy}>
          Завершить
        </button>
      ) : null}
      {changeButton}
      <AttemptReview
        tasks={tasks}
        answers={attempt.answers}
        confirmedAnswers={confirmedAnswers}
        submitted={submitted}
        canClear={!submitted && !busy}
        result={result}
        onClear={clearTask}
      />
    </main>
  );
}
