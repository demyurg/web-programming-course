import { useEffect, useRef, useState } from "react";
import { AttemptReview } from "./AttemptReview";
import { type FormEvent } from "./AnswerField";
import { ModuleList } from "./ModuleList";
import { TaskCard } from "./TaskCard";
import { TaskList } from "./TaskList";
import { replaceByTaskId } from "./attempt";
import {
  ApiError,
  createAttempt,
  deleteAnswer,
  getAttempt,
  getAvailableSets,
  getResult,
  putAnswer,
  submitAttempt,
  type AttemptResult,
  type Connection,
  type ServerAttempt,
  type SetSummary,
} from "./api/trainerApi";
import {
  countProgress,
  findAnswer,
  isAnswered,
  type Answer,
} from "./domain";

type Screen = "task" | "review";

type Retry =
  | { type: "save" | "clear"; taskId: string }
  | { type: "submit" };

const CONNECTION_KEY = "trainer-connection";

function readConnection(): Connection | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CONNECTION_KEY) ?? "null");
    if (typeof saved?.baseUrl === "string" && typeof saved.accessCode === "string") {
      return saved;
    }
  } catch {
    return null;
  }
  return null;
}

function rememberConnection(connection: Connection | null) {
  try {
    if (connection) sessionStorage.setItem(CONNECTION_KEY, JSON.stringify(connection));
    else sessionStorage.removeItem(CONNECTION_KEY);
  } catch {
    // Без хранилища вкладки после обновления потребуется ввести код ещё раз.
  }
}

export default function App() {
  const [initialConnection] = useState(readConnection);
  const [baseUrl, setBaseUrl] = useState(initialConnection?.baseUrl ?? "http://localhost:3001");
  const [accessCode, setAccessCode] = useState(initialConnection?.accessCode ?? "");
  const [connection, setConnection] = useState<Connection | null>(null);
  const [sets, setSets] = useState<SetSummary[]>([]);
  const [attempt, setAttempt] = useState<ServerAttempt | null>(null);
  const [drafts, setDrafts] = useState<Answer[]>([]);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [screen, setScreen] = useState<Screen>("task");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [demoFail, setDemoFail] = useState(false);
  const [retry, setRetry] = useState<Retry | null>(null);
  const pending = useRef(false);

  function forgetAccess() {
    setConnection(null);
    setAccessCode("");
    rememberConnection(null);
  }

  function disconnect() {
    forgetAccess();
    setSets([]);
    setAttempt(null);
    setDrafts([]);
    setResult(null);
    setRetry(null);
    setError("");
    setNote("");
    setDemoFail(false);
  }

  async function guard(nextRetry: Retry | null, job: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setNote("");
    setRetry(null);
    setDemoFail(false);
    try {
      await job();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Ошибка запроса";
      if (e instanceof ApiError && e.status === 401) {
        forgetAccess();
        setError(`${message} Введите код доступа заново.`);
      } else {
        setError(message);
        setRetry(nextRetry);
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function openAttempt(api: Connection, loaded: ServerAttempt) {
    const submitted = loaded.status === "submitted";
    const loadedResult = submitted ? await getResult(api, loaded.id) : null;
    if (attempt?.id !== loaded.id || submitted) {
      setDrafts([]);
      const next = loaded.tasks.findIndex(
        (task) => !isAnswered(findAnswer(loaded.answers, task.id)),
      );
      setCurrentIndex(Math.max(0, next));
    }
    setAttempt(loaded);
    setResult(loadedResult);
    setScreen(submitted ? "review" : "task");
  }

  async function connect(input: Connection) {
    await guard(null, async () => {
      const url = new URL(input.baseUrl.trim());
      if (!["http:", "https:"].includes(url.protocol) ||
          url.username || url.password || url.search || url.hash) {
        throw new Error("Укажите HTTP- или HTTPS-адрес API без логина, параметров и фрагмента.");
      }
      const api = {
        baseUrl: url.href.replace(/\/+$/, ""),
        accessCode: input.accessCode.trim(),
      };
      const catalog = await getAvailableSets(api);
      if (catalog.currentAttemptId !== null) {
        const restored = await getAttempt(api, catalog.currentAttemptId);
        await openAttempt(api, restored);
      } else {
        setAttempt(null);
        setDrafts([]);
        setResult(null);
      }
      setBaseUrl(api.baseUrl);
      setSets(catalog.sets);
      setConnection(api);
      rememberConnection(api);
    });
  }

  useEffect(() => {
    if (initialConnection) void connect(initialConnection);
  }, [initialConnection]);

  async function beginAttempt(setId: string) {
    if (!connection) return;
    await guard(null, async () => {
      const created = await createAttempt(connection, setId);
      await openAttempt(connection, created);
    });
  }

  const confirmed = attempt?.answers ?? [];
  const answers = [...drafts, ...confirmed.filter((item) => !findAnswer(drafts, item.taskId))];
  const task = attempt?.tasks[currentIndex];
  const progress = attempt ? countProgress(attempt, answers) : null;
  const skipped = attempt?.tasks.filter((item) => !isAnswered(findAnswer(answers, item.id))) ?? [];
  const canEdit = attempt?.status === "in-progress";

  async function writeAnswer(
    api: Connection,
    attemptId: string,
    taskId: string,
    answer: Answer | undefined,
    fail: boolean,
  ) {
    const updated = answer && isAnswered(answer)
      ? await putAnswer(api, attemptId, answer, fail)
      : await deleteAnswer(api, attemptId, taskId, fail);
    setAttempt(updated);
    setDrafts((prev) => prev.filter((item) => item.taskId !== taskId));
  }

  async function save(
    taskId: string,
    action: "save" | "clear",
    answer = findAnswer(answers, taskId),
  ) {
    if (!connection || !attempt || !canEdit) return;
    if (action === "save" && !answer) {
      setNote("Пустой ответ на сервер не отправляется");
      return;
    }
    if (action === "clear" && answer) {
      setDrafts((prev) => replaceByTaskId(prev, answer));
    }
    const next = action === "clear" ? undefined : answer;
    await guard({ type: action, taskId }, async () => {
      await writeAnswer(connection, attempt.id, taskId, next, demoFail);
      setNote(isAnswered(next) ? "Сервер подтвердил сохранение" : "Сервер подтвердил удаление");
    });
  }

  async function finish(skipConfirm = false) {
    if (!connection || !attempt || !canEdit) return;

    if (!skipConfirm && skipped.length > 0) {
      const names = skipped.map((task) => task.id).join(", ");
      const ok = window.confirm(
        `Не все задания заполнены (${names}). Завершить?`,
      );
      if (!ok) return;
    }

    await guard({ type: "submit" }, async () => {
      let fail = demoFail;
      for (const draft of drafts) {
        await writeAnswer(connection, attempt.id, draft.taskId, draft, fail);
        fail = false;
      }
      const loadedResult = await submitAttempt(connection, attempt.id, fail);
      setAttempt((prev) => prev && { ...prev, status: "submitted" });
      setResult(loadedResult);
      setScreen("review");
      setNote("Попытка отправлена");
    });
  }

  function onRetry() {
    if (!retry) return;
    if (retry.type === "submit") void finish(true);
    else void save(retry.taskId, retry.type);
  }

  function handleFormEvent(event: FormEvent) {
    const answer: Answer =
      event.type === "choose"
        ? { taskId: event.taskId, kind: "single-choice", optionId: event.optionId }
        : { taskId: event.taskId, kind: "short-text", text: event.text };

    setNote("");
    if (retry?.type !== "save" || retry.taskId !== answer.taskId) {
      setError("");
      setRetry(null);
    }
    setDrafts((prev) => replaceByTaskId(prev, answer));
    if (event.type === "choose") void save(answer.taskId, "save", answer);
  }

  function goTo(index: number) {
    if (!attempt) return;
    const last = attempt.tasks.length - 1;
    const next = Math.max(0, Math.min(index, last));
    setCurrentIndex(next);
    setScreen("task");
    setNote("");
  }

  const title = connection && attempt && sets.find((set) => set.id === attempt.setId)?.title;

  return (
    <main>
      <h1>{title || "Тренажёр"}</h1>
      {!connection ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void connect({ baseUrl, accessCode });
          }}
        >
          <fieldset disabled={busy}>
            <legend>Подключение</legend>
            <label>
              Адрес API{" "}
              <input
                type="url"
                required
                value={baseUrl}
                onChange={(event) => {
                  disconnect();
                  setBaseUrl(event.target.value);
                }}
              />
            </label>
            <label>
              Код доступа{" "}
              <input
                type="password"
                required
                autoComplete="off"
                value={accessCode}
                onChange={(event) => setAccessCode(event.target.value)}
              />
            </label>
            <button type="submit" disabled={!baseUrl.trim() || !accessCode.trim()}>
              Подключиться
            </button>
          </fieldset>
        </form>
      ) : (
        <p>
          API: {connection.baseUrl}{" "}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!drafts.length || window.confirm("Отбросить неподтверждённые ответы и сменить подключение?")) {
                disconnect();
              }
            }}
          >
            Сменить подключение
          </button>
        </p>
      )}
      {busy ? <p>Запрос выполняется, кнопки временно недоступны.</p> : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {note ? <p className="ok">{note}</p> : null}
      {retry ? (
        <p>
          <button type="button" disabled={busy} onClick={onRetry}>
            Повторить
          </button>
        </p>
      ) : null}

      {connection && !attempt ? (
        <ModuleList sets={sets} busy={busy} onStart={beginAttempt} />
      ) : null}

      {connection && attempt && progress ? (
        <>
          <h2>Вопросов: {attempt.tasks.length}</h2>
          <p>Попытка {attempt.id}, статус {attempt.status}.</p>
          <p aria-live="polite">
            Прогресс: {progress.filled} из {progress.total}
          </p>
          <p>
            Пропуски:{" "}
            {skipped.length === 0
              ? "нет"
              : skipped.map((item) => item.id).join(", ")}
          </p>
          {canEdit ? (
            <>
              <p>
                Выбор варианта уходит на сервер сразу. Текст сохраняется кнопкой
                «Сохранить ответ» или при завершении попытки.
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={demoFail}
                  disabled={busy}
                  onChange={(event) => setDemoFail(event.target.checked)}
                />{" "}
                Сломать следующий запрос (учебный сервер вернёт 500)
              </label>
              {drafts.length > 0 ? <p>Есть неподтверждённые ответы.</p> : null}
            </>
          ) : null}

          <div className="layout">
            <section>
              <h2>Список</h2>
              <TaskList
                tasks={attempt.tasks}
                selectedId={task?.id ?? ""}
                disabled={!canEdit || busy}
                onChoose={(id) => {
                  const index = attempt.tasks.findIndex((item) => item.id === id);
                  goTo(index);
                }}
              />
            </section>

            <section>
              {screen === "task" && canEdit ? (
                <>
                  <h2>
                    {task ? `Задание ${currentIndex + 1} из ${attempt.tasks.length}` : "В модуле нет заданий"}
                  </h2>
                  <TaskCard
                    task={task}
                    answer={findAnswer(answers, task?.id ?? "")}
                    onChange={handleFormEvent}
                    disabled={!canEdit || busy}
                  />
                  <p>
                    <button
                      type="button"
                      disabled={busy || !task}
                      onClick={() => task && void save(task.id, "clear")}
                    >
                      Очистить ответ
                    </button>{" "}
                    <button
                      type="button"
                      disabled={busy || !task}
                      onClick={() => task && void save(task.id, "save")}
                    >
                      Сохранить ответ
                    </button>
                  </p>
                  <p>
                    <button
                      type="button"
                      disabled={busy || currentIndex === 0}
                      onClick={() => goTo(currentIndex - 1)}
                    >
                      Назад
                    </button>{" "}
                    <button
                      type="button"
                      disabled={busy || currentIndex >= attempt.tasks.length - 1}
                      onClick={() => goTo(currentIndex + 1)}
                    >
                      Далее
                    </button>{" "}
                    <button type="button" disabled={busy} onClick={() => setScreen("review")}>
                      К обзору
                    </button>{" "}
                    <button type="button" disabled={busy} onClick={() => void finish()}>
                      Завершить
                    </button>
                  </p>
                </>
              ) : (
                <AttemptReview
                  tasks={attempt.tasks}
                  answers={answers}
                  result={result}
                  canEdit={canEdit}
                  busy={busy}
                  onClear={(taskId) => void save(taskId, "clear")}
                  onBack={() => setScreen("task")}
                  onFinish={() => void finish()}
                />
              )}
            </section>
          </div>
        </>
      ) : null}
    </main>
  );
}
