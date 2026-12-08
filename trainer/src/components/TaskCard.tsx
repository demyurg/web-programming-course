import type { Task, Answer } from "../model/domain";

type TaskCardProps = {
  task: Task;
  answer: Answer | undefined;
  disabled?: boolean;
  onAnswerChange: (answer: Answer) => void;
  onClearAnswer: () => void;
};

export function TaskCard({ task, answer, disabled = false, onAnswerChange, onClearAnswer }: TaskCardProps) {
  return (
    <div className="card">
      <h3>Тема: {task.topic}</h3>
      <p style={{ fontWeight: 600, fontSize: 18, margin: "8px 0 16px" }}>{task.prompt}</p>

      {task.code && <pre className="code">{task.code}</pre>}

      <div style={{ marginTop: 20 }}>
        {task.kind === "single-choice" ? (
          <fieldset style={{ border: "none", padding: 0 }}>
            {task.options.map((option) => {
              const selected = answer?.kind === "single-choice" && answer.optionId === option.id;
              return (
                <label key={option.id} className={`radio-row ${selected ? "is-selected" : ""}`}>
                  <input
                    type="radio"
                    name={`task-${task.id}`}
                    checked={selected}
                    disabled={disabled}
                    onChange={() =>
                      onAnswerChange({ taskId: task.id, kind: "single-choice", optionId: option.id })
                    }
                  />
                  {option.label}
                </label>
              );
            })}
          </fieldset>
        ) : (
          <div>
            <label style={{ fontWeight: 600, display: "block", marginBottom: 8 }}>Ваш ответ:</label>
            <textarea
              className="field"
              value={answer?.kind === "short-text" ? answer.text : ""}
              disabled={disabled}
              onChange={(e) =>
                onAnswerChange({ taskId: task.id, kind: "short-text", text: e.target.value })
              }
            />
          </div>
        )}

        {answer && !disabled && (
          <button className="btn btn-danger" onClick={onClearAnswer} style={{ marginTop: 15 }}>
            Очистить ответ
          </button>
        )}
      </div>
    </div>
  );
}