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
    <div style={{ padding: "20px", border: "1px solid #ccc", borderRadius: "8px", background: "#fff" }}>
      <h3 style={{ color: "#555", fontSize: "14px", textTransform: "uppercase" }}>
        Тема: {task.topic}
      </h3>
      <p style={{ fontWeight: "bold", fontSize: "18px" }}>{task.prompt}</p>

      {task.code && (
        <pre style={{ background: "#f4f4f4", padding: "10px", borderRadius: "4px", overflowX: "auto" }}>
          {task.code}
        </pre>
      )}

      <div style={{ marginTop: "20px" }}>
        {task.kind === "single-choice" ? (
          <fieldset disabled={disabled} style={{ border: "none", padding: 0 }}>
            <legend style={{ fontWeight: "bold", marginBottom: "10px" }}>Выберите вариант:</legend>
            {task.options.map((option) => (
              <label key={option.id} style={{ display: "block", margin: "10px 0", cursor: disabled ? "default" : "pointer" }}>
                <input
                  type="radio"
                  name={`task-${task.id}`}
                  checked={answer?.kind === "single-choice" && answer.optionId === option.id}
                  disabled={disabled}
                  onChange={() =>
                    onAnswerChange({ taskId: task.id, kind: "single-choice", optionId: option.id })
                  }
                />
                {" "}{option.label}
              </label>
            ))}
          </fieldset>
        ) : (
          <div>
            <label style={{ fontWeight: "bold", display: "block", marginBottom: "8px" }}>Ваш ответ:</label>
            <textarea
              value={answer?.kind === "short-text" ? answer.text : ""}
              disabled={disabled}
              onChange={(e) =>
                onAnswerChange({ taskId: task.id, kind: "short-text", text: e.target.value })
              }
              style={{ width: "100%", minHeight: "100px", padding: "8px", boxSizing: "border-box" }}
            />
          </div>
        )}

        {answer && !disabled && (
          <button
            onClick={onClearAnswer}
            style={{
              marginTop: "15px",
              padding: "8px 16px",
              cursor: "pointer",
              color: "#d32f2f",
              background: "#fff",
              border: "1px solid #d32f2f",
              borderRadius: "4px",
            }}
          >
            Очистить ответ
          </button>
        )}
      </div>
    </div>
  );
}