import { useEffect, useReducer, useState } from "react";
import type { Answer, Task } from "./domain";
import { TaskList } from "./TaskList";
import { TaskCard } from "./TaskCard";
import { setAnswer, clearAnswer, trySubmit, isAnswerFilled } from "./attemptRules";
import { mainSet } from "./demo";

const DRAFT_KEY = "trainer-draft";

// Тип для режима попытки
type AttemptStatus = "in-progress" | "submitted";

// Черновик L4: version, setId, taskId, answers, status
type Draft = {
  version: 1;
  setId: string;
  taskId: string;
  answers: Answer[];
  status: AttemptStatus;
};

type AttemptState = {
  answers: Answer[];
  status: AttemptStatus;
  currentIndex: number;
  showReview: boolean;
};

type AttemptAction =
  | { type: "SET_ANSWER"; payload: Answer }
  | { type: "CLEAR_ANSWER"; payload: string }
  | { type: "NEXT" }
  | { type: "PREV" }
  | { type: "JUMP"; payload: number }
  | { type: "TOGGLE_REVIEW" }
  | { type: "SUBMIT" }
  | { type: "RESTART" }
  | { type: "RESTORE"; payload: Draft };

const initialState: AttemptState = {
  answers: [],
  status: "in-progress",
  currentIndex: 0,
  showReview: false,
};

// Reducer — чистая функция: никаких localStorage внутри
function attemptReducer(state: AttemptState, action: AttemptAction): AttemptState {
  // ЗАЩИТА: завершённую попытку нельзя редактировать, только начать заново
  if (state.status === "submitted" && action.type !== "RESTART" && action.type !== "RESTORE") {
    return state;
  }

  switch (action.type) {
    case "SET_ANSWER":
      return { ...state, answers: setAnswer(state.answers, action.payload) };
    case "CLEAR_ANSWER":
      return { ...state, answers: clearAnswer(state.answers, action.payload) };
    case "NEXT":
      return { ...state, currentIndex: Math.min(state.currentIndex + 1, mainSet.tasks.length - 1) };
    case "PREV":
      return { ...state, currentIndex: Math.max(state.currentIndex - 1, 0) };
    case "JUMP":
      return { ...state, currentIndex: Math.max(0, Math.min(action.payload, mainSet.tasks.length - 1)) };
    case "TOGGLE_REVIEW":
      return { ...state, showReview: !state.showReview };
    case "SUBMIT":
      return { ...state, status: "submitted", showReview: false };
    case "RESTART":
      return initialState;
    case "RESTORE": {
      const index = mainSet.tasks.findIndex((t) => t.id === action.payload.taskId);
      return {
        answers: action.payload.answers,
        status: action.payload.status,
        currentIndex: index >= 0 ? index : 0,
        showReview: false,
      };
    }
    default:
      return state;
  }
}

// Валидация unknown → Draft. null = повреждён/не совместим
function validateDraft(raw: unknown, tasks: Task[]): Draft | null {
  if (typeof raw !== "object" || raw === null) return null;
  const d = raw as Record<string, unknown>;

  if (d.version !== 1) return null;
  if (d.setId !== mainSet.id) return null;
  if (d.status !== "in-progress" && d.status !== "submitted") return null;
  if (typeof d.taskId !== "string") return null;
  if (!Array.isArray(d.answers)) return null;

  // Каждый ответ должен соответствовать заданию текущего набора
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  for (const a of d.answers as unknown[]) {
    if (typeof a !== "object" || a === null) return null;
    const ans = a as Record<string, unknown>;
    const task = taskById.get(ans.taskId as string);
    if (!task || ans.kind !== task.kind) return null;
    if (task.kind === "short-text" && typeof ans.text !== "string") return null;
    if (task.kind === "single-choice" && typeof ans.optionId !== "string") return null;
  }

  return d as unknown as Draft;
}

export function App() {
  const [state, dispatch] = useReducer(attemptReducer, initialState);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Чтение черновика: один раз при монтировании
  useEffect(() => {
    let raw: string | null;
    try {
      raw = localStorage.getItem(DRAFT_KEY);
    } catch {
      setStorageError("Хранилище недоступно. Ввод продолжается в этой вкладке, но черновик не сохранится.");
      setLoaded(true);
      return;
    }

    if (raw === null) {
      setLoaded(true); // «нет черновика» — отдельное состояние, без ошибки
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      setStorageError("Черновик повреждён (не удалось прочитать JSON). Нажмите «Новая попытка», чтобы начать заново.");
      setLoaded(true);
      return;
    }

    const draft = validateDraft(parsed, mainSet.tasks);
    if (!draft) {
      setStorageError("Черновик относится к другому набору или несовместим. Нажмите «Новая попытка», чтобы начать заново.");
      setLoaded(true);
      return;
    }

    dispatch({ type: "RESTORE", payload: draft });
    setLoaded(true);
  }, []);

  // Запись черновика: синхронизация после изменения состояния
  useEffect(() => {
    if (!loaded) return;

    const currentTask = mainSet.tasks[state.currentIndex];
    const draft: Draft = {
      version: 1,
      setId: mainSet.id,
      taskId: currentTask ? currentTask.id : "",
      answers: state.answers,
      status: state.status,
    };

    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Отказ хранилища не блокирует ввод
      setStorageError("Не удалось сохранить черновик (квота или приватный режим). Ввод продолжается без сохранения.");
    }
  }, [state.answers, state.currentIndex, state.status, loaded]);

  const currentTask = mainSet.tasks[state.currentIndex];
  const totalCount = mainSet.tasks.length;

  // Производное значение — прогресс, не храним в state
  const filledCount = mainSet.tasks.filter((task) =>
    isAnswerFilled(state.answers.find((a) => a.taskId === task.id))
  ).length;

  const answerFor = (taskId: string): Answer | undefined =>
    state.answers.find((a) => a.taskId === taskId);

  const handleSubmitClick = () => {
    const result = trySubmit(mainSet.tasks, state.answers);
    if (!result.ok) {
      const ids = result.missingIds.join(", ");
      const confirmed = window.confirm(`Не все задания заполнены. Пропущены: ${ids}. Всё равно завершить?`);
      if (!confirmed) return;
    }
    dispatch({ type: "SUBMIT" });
  };

  // Явный сброс: чистим и память, и хранилище
  const handleRestart = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* хранилище недоступно — сброс всё равно чистит память */
    }
    setStorageError(null);
    dispatch({ type: "RESTART" });
  };

  const banner = storageError && (
    <div style={{ background: "#fff3cd", border: "1px solid #ffc107", padding: "10px 14px", borderRadius: "6px", marginBottom: "20px" }}>
      {storageError}
    </div>
  );

  // ЭКРАН 1: Попытка завершена (submitted НЕ восстанавливается как редактируемая)
  if (state.status === "submitted") {
    return (
      <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
        <h1>{mainSet.title}</h1>
        {banner}
        <section style={{ background: "#f9f9f9", padding: "20px", borderRadius: "8px" }}>
          <h2>Попытка завершена</h2>
          <p>Ваши ответы:</p>
          <ul style={{ lineHeight: "1.8" }}>
            {mainSet.tasks.map((task) => {
              const answer = answerFor(task.id);
              return (
                <li key={task.id}>
                  <strong>{task.topic}:</strong> {task.prompt}<br />
                  <em>Ответ: </em>
                  {answer
                    ? answer.kind === "single-choice"
                      ? task.kind === "single-choice" && task.options.find((o) => o.id === answer.optionId)?.label
                      : answer.text || "(пусто)"
                    : "(не отвечено)"}
                </li>
              );
            })}
          </ul>
          <button
            onClick={handleRestart}
            style={{ marginTop: "20px", padding: "10px 20px", cursor: "pointer" }}
          >
            Новая попытка
          </button>
        </section>
      </main>
    );
  }

  // ЭКРАН 2: Обзор ответов перед завершением
  if (state.showReview) {
    return (
      <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
        <h1>Обзор ответов перед завершением</h1>
        <p style={{ color: "#666", marginBottom: "20px" }}>Прогресс: {filledCount} из {totalCount}</p>
        {banner}

        <section style={{ background: "#fff", padding: "20px", borderRadius: "8px", border: "1px solid #ccc" }}>
          {mainSet.tasks.map((task) => {
            const answer = answerFor(task.id);
            const isFilled = isAnswerFilled(answer);
            return (
              <div key={task.id} style={{ marginBottom: "20px", paddingBottom: "20px", borderBottom: "1px solid #eee" }}>
                <h3>{isFilled ? "✅" : "⚠️"} {task.topic}</h3>
                <p>{task.prompt}</p>
                <div style={{ background: "#f4f4f4", padding: "10px", borderRadius: "4px", marginBottom: "10px" }}>
                  <strong>Ваш ответ: </strong>
                  {answer
                    ? answer.kind === "single-choice"
                      ? task.kind === "single-choice" && task.options.find((o) => o.id === answer.optionId)?.label
                      : answer.text || "(пусто)"
                    : "(не отвечено)"}
                </div>
                <button
                  onClick={() => dispatch({ type: "CLEAR_ANSWER", payload: task.id })}
                  style={{ padding: "8px 16px", cursor: "pointer", color: "#d32f2f", background: "#fff", border: "1px solid #d32f2f", borderRadius: "4px" }}
                >
                  Очистить ответ
                </button>
              </div>
            );
          })}
        </section>

        <div style={{ marginTop: "20px", display: "flex", gap: "10px" }}>
          <button onClick={() => dispatch({ type: "TOGGLE_REVIEW" })} style={{ padding: "10px 20px", cursor: "pointer" }}>
            ← Вернуться к заданиям
          </button>
          <button
            onClick={handleSubmitClick}
            style={{ padding: "10px 20px", marginLeft: "auto", cursor: "pointer", background: "#4caf50", color: "white", border: "none", borderRadius: "4px" }}
          >
            Подтвердить и завершить
          </button>
        </div>
      </main>
    );
  }

  // ЭКРАН 3: Обычное прохождение
  return (
    <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px", fontFamily: "sans-serif" }}>
      <h1>{mainSet.title}</h1>
      <p style={{ color: "#666", marginBottom: "20px" }}>Прогресс: {filledCount} из {totalCount}</p>
      {banner}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "30px" }}>
        <aside>
          <h2>Список заданий</h2>
          <TaskList
            tasks={mainSet.tasks}
            currentIndex={state.currentIndex}
            onSelect={(index) => dispatch({ type: "JUMP", payload: index })}
            answers={state.answers}
          />
        </aside>

        <section>
          <h2>Задание {state.currentIndex + 1} из {totalCount}</h2>
          {currentTask && (
            <TaskCard
              task={currentTask}
              answer={answerFor(currentTask.id)}
              onAnswerChange={(answer) => dispatch({ type: "SET_ANSWER", payload: answer })}
              onClearAnswer={() => dispatch({ type: "CLEAR_ANSWER", payload: currentTask.id })}
            />
          )}

          <div style={{ marginTop: "20px", display: "flex", gap: "10px" }}>
            <button
              onClick={() => dispatch({ type: "PREV" })}
              disabled={state.currentIndex === 0}
              style={{ padding: "10px 20px", cursor: "pointer" }}
            >
              Назад
            </button>
            <button
              onClick={() => dispatch({ type: "NEXT" })}
              disabled={state.currentIndex === totalCount - 1}
              style={{ padding: "10px 20px", cursor: "pointer" }}
            >
              Далее
            </button>
            <button
              onClick={() => dispatch({ type: "TOGGLE_REVIEW" })}
              style={{ padding: "10px 20px", marginLeft: "auto", cursor: "pointer" }}
            >
              Обзор и завершение
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}