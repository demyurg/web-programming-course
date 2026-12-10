import { useEffect, useState } from "react";
import type { Answer, Task } from "../model/domain";

type Props = {
  task: Task;
  answer: Answer | undefined;
  pending: boolean;
  saving: boolean;
  disabled: boolean;
  busy: boolean;
  onChange: (next: Answer) => void;
  onSave: () => void;
  onClear: () => void;
};

export function TaskCard({ task, answer, pending, saving, disabled, busy, onChange, onSave, onClear }: Props) {
  const [localText, setLocalText] = useState("");

  useEffect(() => {
    setLocalText(answer?.kind === "short-text" ? answer.text : "");
  }, [answer]);

  return (
    <article className="task-card">
      <h3>{task.prompt}</h3>
      {task.code && <pre>{task.code}</pre>}

      {task.kind === "single-choice" ? (
        <fieldset className="options" disabled={disabled || busy}>
          <legend>Выберите вариант ответа</legend>
          {task.options.map((option) => (
            <label key={option.id} className="option">
              <input
                type="radio"
                name={task.id}
                checked={answer?.kind === "single-choice" && answer.optionId === option.id}
                onChange={() => onChange({ taskId: task.id, kind: "single-choice", optionId: option.id })}
              />
              <span className="option__label">{option.label}</span>
            </label>
          ))}
        </fieldset>
      ) : (
        <div className="textarea-wrap">
          <label htmlFor={`answer-${task.id}`}>Ваш ответ</label>
          <textarea
            id={`answer-${task.id}`}
            disabled={disabled}
            value={localText}
            onChange={(e) => {
              const text = e.target.value;
              setLocalText(text);
              onChange({ taskId: task.id, kind: "short-text", text });
            }}
          />
        </div>
      )}

      {!disabled && (
        <div className="task-card__actions">
          <button type="button" className="btn" onClick={onSave} disabled={!pending || saving}>
            {saving ? "Сохранение…" : "Сохранить ответ"}
          </button>
          {answer && (
            <button type="button" className="btn" onClick={onClear} disabled={busy}>
              Очистить
            </button>
          )}
        </div>
      )}
      {pending && !saving && <p className="muted">Черновик не сохранён на сервере.</p>}
    </article>
  );
}