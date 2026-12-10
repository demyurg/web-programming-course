import { findAnswer, isAnswerFilled, type Answer, type Task } from "../domain";
import type { SyncState } from "../sync";

type AttemptReviewProps = {
  tasks: Task[];
  answers: Answer[];
  states: Record<string, SyncState>;
  editable: boolean;
  busy: boolean;
  onOpen: (taskId: string) => void;
  onClear: (taskId: string) => void;
};

function describeAnswer(task: Task, answer: Answer | undefined): string {
  if (answer === undefined || !isAnswerFilled(answer)) return "";
  if (answer.kind === "single-choice" && task.kind === "single-choice") {
    return task.options.find((option) => option.id === answer.optionId)?.label ?? "";
  }
  if (answer.kind === "short-text") return answer.text.trim();
  return "";
}

const STATE_LABEL: Record<SyncState, string> = {
  empty: "",
  synced: "сохранено на сервере",
  unsaved: "не сохранено на сервере",
};

export default function AttemptReview({
  tasks,
  answers,
  states,
  editable,
  busy,
  onOpen,
  onClear,
}: AttemptReviewProps) {
  const filled = tasks.filter((task) => describeAnswer(task, findAnswer(answers, task.id)) !== "").length;

  return (
    <section className="card review">
      <p className="meta">{editable ? "Обзор попытки" : "Попытка отправлена"}</p>
      <h2>Обзор ответов</h2>
      <p>
        Заполнено {filled} из {tasks.length}.{" "}
        {editable ? "Ответ можно очистить прямо отсюда." : "Редактирование закрыто."}
      </p>
      <ol className="review-list">
        {tasks.map((task) => {
          const answer = findAnswer(answers, task.id);
          const value = describeAnswer(task, answer);
          const state = states[task.id] ?? "empty";
          return (
            <li key={task.id}>
              <strong>{task.prompt}</strong>
              {task.code !== undefined && (
                <pre className="code">
                  <code>{task.code}</code>
                </pre>
              )}
              {value === "" ? (
                <p className="note">Ответ не дан.</p>
              ) : (
                <p className="review-answer">{value}</p>
              )}
              {STATE_LABEL[state] !== "" && <p className={`sync-state sync-${state}`}>{STATE_LABEL[state]}</p>}
              {editable && (
                <div className="review-actions">
                  <button type="button" onClick={() => onOpen(task.id)}>
                    Открыть задание
                  </button>
                  <button
                    type="button"
                    onClick={() => onClear(task.id)}
                    disabled={busy || (answer === undefined && state === "empty")}
                  >
                    Очистить ответ
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
