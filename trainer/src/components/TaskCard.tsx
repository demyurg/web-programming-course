import { useState, useEffect } from "react";
import type { Task, Answer } from "../model/domain";

type TaskCardProps = {
  task: Task;
  answer: Answer | undefined;
  onAnswerChange: (answer: Answer) => void;
  onClearAnswer: () => void;
  disabled: boolean;
  isSaving: boolean;
  error: string | null;
  onRetry: () => void;
};

export function TaskCard({
  task,
  answer,
  onAnswerChange,
  onClearAnswer,
  disabled,
  isSaving,
  error,
  onRetry,
}: TaskCardProps) {
  // Локальное состояние для текста — не зависит от сервера
  const [localText, setLocalText] = useState(
    answer?.kind === "short-text" ? answer.text : ""
  );

  // Синхронизируем локальный текст, если ответ пришёл с сервера
  // (например, после загрузки страницы или после очистки)
  useEffect(() => {
    if (answer?.kind === "short-text") {
      setLocalText(answer.text);
    } else {
      setLocalText("");
    }
  }, [answer?.taskId, answer?.kind]);

  return (
    <div style={{ padding: "20px", border: "1px solid #ccc", borderRadius: "8px", background: "#fff" }}>
      <h3 style={{ color: "#555", fontSize: "14px", textTransform: "uppercase" }}>
        Тема: {task.topic}
      </h3>
      <p style={{ fontSize: "18px", fontWeight: "bold", margin: "10px 0" }}>
        {task.text}
      </p>

      {task.code && (
        <pre style={{ background: "#f4f4f4", padding: "10px", borderRadius: "4px", overflowX: "auto" }}>
          {task.code}
        </pre>
      )}

      <div style={{ marginTop: "20px" }}>
        {task.kind === "single-choice" ? (
          <fieldset disabled={disabled || isSaving} style={{ border: "none", padding: 0 }}>
            <legend style={{ fontWeight: "bold", marginBottom: "10px" }}>Выберите вариант:</legend>
            {task.options.map((option) => (
              <label key={option.id} style={{ display: "block", margin: "10px 0", cursor: "pointer" }}>
                <input
                  type="radio"
                  name={`task-${task.id}`}
                  checked={answer?.kind === "single-choice" && answer.optionId === option.id}
                  onChange={() => {
                    onAnswerChange({
                      taskId: task.id,
                      kind: "single-choice",
                      optionId: option.id,
                    });
                  }}
                />
                {" "}{option.label}
              </label>
            ))}
          </fieldset>
        ) : (
          <div>
            <label htmlFor={`textarea-${task.id}`} style={{ fontWeight: "bold", display: "block", marginBottom: "10px" }}>
              Ваш ответ:
            </label>
            <textarea
              id={`textarea-${task.id}`}
              value={localText}
              onChange={(e) => {
                // Только локальное обновление — без запроса на сервер
                setLocalText(e.target.value);
              }}
              onBlur={() => {
                // Отправляем на сервер, когда курсор ушёл из поля
                onAnswerChange({
                  taskId: task.id,
                  kind: "short-text",
                  text: localText,
                });
              }}
              disabled={disabled}
              style={{
                width: "100%",
                minHeight: "100px",
                padding: "10px",
                fontFamily: "inherit",
                fontSize: "16px",
                boxSizing: "border-box",
              }}
            />
            {isSaving && (
              <p style={{ color: "#666", fontSize: "14px", marginTop: "8px" }}>
                Сохранение...
              </p>
            )}
          </div>
        )}

        {answer && !disabled && (
          <button
            onClick={onClearAnswer}
            disabled={isSaving}
            style={{ marginTop: "15px", padding: "8px 16px", cursor: "pointer", color: "#d32f2f", background: "#fff", border: "1px solid #d32f2f", borderRadius: "4px" }}
          >
            Очистить ответ
          </button>
        )}

        {error && (
          <div style={{ marginTop: "15px", padding: "10px", background: "#ffebee", border: "1px solid #d32f2f", borderRadius: "4px", color: "#d32f2f" }}>
            <p style={{ margin: "0 0 10px 0" }}>{error}</p>
            <button onClick={onRetry} style={{ padding: "6px 12px", cursor: "pointer" }}>Повторить</button>
          </div>
        )}
      </div>
    </div>
  );
}