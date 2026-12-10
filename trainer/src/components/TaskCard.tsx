import { isAnswerFilled, type Answer, type Task } from "../domain";
import type { SyncState } from "../sync";

type TaskCardProps = {
  task: Task;
  answer: Answer | undefined; // локальный ввод
  syncState: SyncState; // что подтвердил сервер
  canClear: boolean;
  busy: boolean; // идёт запрос: кнопки недоступны
  onChange: (answer: Answer) => void;
  onSave: () => void;
  onClear: () => void;
};

const SYNC_TEXT: Record<SyncState, string> = {
  empty: "Ответа нет.",
  synced: "Сервер подтвердил ответ.",
  unsaved: "Не сохранено на сервере.",
};

export default function TaskCard({
  task,
  answer,
  syncState,
  canClear,
  busy,
  onChange,
  onSave,
  onClear,
}: TaskCardProps) {
  const selectedOptionId = answer?.kind === "single-choice" ? answer.optionId : "";
  const text = answer?.kind === "short-text" ? answer.text : "";
  const canSave = answer !== undefined && isAnswerFilled(answer) && syncState === "unsaved";

  return (
    <article className="card">
      <p className="meta">
        {task.topic} · {task.kind === "single-choice" ? "выбор ответа" : "текстовый ответ"}
      </p>

      <h2>{task.prompt}</h2>

      {task.code !== undefined && (
        <pre className="code">
          <code>{task.code}</code>
        </pre>
      )}

      {task.kind === "single-choice" ? (
        <fieldset className="options">
          <legend className="visually-hidden">Варианты ответа</legend>
          {task.options.map((option) => (
            <label key={option.id} className="option">
              <input
                type="radio"
                name={`task-${task.id}`}
                value={option.id}
                checked={selectedOptionId === option.id}
                disabled={busy}
                onChange={() =>
                  onChange({ taskId: task.id, kind: "single-choice", optionId: option.id })
                }
              />
              {option.label}
            </label>
          ))}
        </fieldset>
      ) : (
        <label className="text-answer">
          Ваш ответ
          <textarea
            rows={6}
            disabled={busy}
            value={text}
            onChange={(event) =>
              onChange({ taskId: task.id, kind: "short-text", text: event.target.value })
            }
          />
        </label>
      )}

      <p className={`sync-state sync-${syncState}`} aria-live="polite">
        {SYNC_TEXT[syncState]}
      </p>

      <div className="card-actions">
        {task.kind === "short-text" && (
          <button type="button" className="primary" onClick={onSave} disabled={busy || !canSave}>
            Сохранить ответ
          </button>
        )}
        <button type="button" onClick={onClear} disabled={busy || !canClear}>
          Очистить ответ
        </button>
      </div>
    </article>
  );
}