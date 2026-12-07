import { useEffect, useState } from "react";
import type { Answer, Task } from "../model/domain";

type Props = {
  task: Task;
  answer: Answer | undefined;
  disabled: boolean; // блокировка, если попытка завершена (submitted)
  busy: boolean;     // блокировка кнопок во время запроса
  onChange: (next: Answer) => void;
  onClear: () => void;
};

export function TaskCard({ task, answer, disabled, busy, onChange, onClear }: Props) {
  // Локальное состояние для текста
  const [localText, setLocalText] = useState("");

  // Синхронизация, если ответ пришел извне (восстановление, сброс)
  useEffect(() => {
    if (answer?.kind === "short-text") {
      setLocalText(answer.text);
    } else {
      setLocalText("");
    }
  }, [answer]);

  return (
    <article className="task-card">
      {/* ... заголовок и код задания без изменений ... */}

      {task.kind === "single-choice" ? (
        <fieldset className="options">
          <legend>Выберите вариант ответа</legend>
          {task.options.map((option) => (
            <label key={option.id} className="option">
              <input
                type="radio"
                name={task.id}
                disabled={disabled || busy} // радио-кнопки можно блокировать
                checked={
                  answer?.kind === "single-choice" &&
                  answer.optionId === option.id
                }
                onChange={() =>
                  onChange({
                    taskId: task.id,
                    kind: "single-choice",
                    optionId: option.id,
                  })
                }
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
            disabled={disabled} // ТЕКСТОВОЕ ПОЛЕ БЛОКИРУЕТСЯ ТОЛЬКО ПРИ SUBMITTED
            value={localText}
            onChange={(event) => {
              const text = event.target.value;
              setLocalText(text); // Обновляем локально мгновенно (без потери фокуса)
              onChange({        // Отправляем наверх (в App) для сохранения на сервер
                taskId: task.id,
                kind: "short-text",
                text: text,
              });
            }}
          />
        </div>
      )}

      {!disabled && answer && (
        <div className="task-card__actions">
          <button 
            type="button" 
            className="btn" 
            onClick={onClear}
            disabled={busy} // Кнопку очистки блокируем во время запроса
          >
            Очистить ответ
          </button>
        </div>
      )}
    </article>
  );
}