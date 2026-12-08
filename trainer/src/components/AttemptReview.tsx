import type { TrainingSet } from "../model/domain";
import type { State } from "../model/attempt";

type Props = {
  trainingSet: TrainingSet;
  state: State;
  onBack: () => void;
  onDelete: (taskId: string) => void;
  onFinish: () => void;
  onRetrySync: () => void;
};

export function AttemptReview({
  trainingSet,
  state,
  onBack,
  onDelete,
  onFinish,
  onRetrySync,
}: Props) {
  const pendingCount = Object.keys(state.pendingAnswers).length;

  return (
    <div>
      <h1>Обзор ответов</h1>

      {(state.error || pendingCount > 0) && (
        <div
          role="alert"
          style={{
            background: "#f8d7da",
            color: "#721c24",
            padding: "10px",
            marginBottom: "15px",
            borderRadius: "4px",
          }}
        >
          <div>
            {state.error ||
              `Есть неподтверждённые на сервере изменения (${pendingCount} шт.).`}
          </div>
          {pendingCount > 0 && (
            <button
              type="button"
              onClick={onRetrySync}
              disabled={state.loading}
              style={{ marginTop: "8px" }}
            >
              Повторить отправку ({pendingCount})
            </button>
          )}
        </div>
      )}

      {trainingSet.tasks.map((task, index) => {
        const ans = state.answers[task.id];
        const isPending = Object.prototype.hasOwnProperty.call(
          state.pendingAnswers,
          task.id
        );
        let text = "Нет ответа";

        if (ans) {
          if (ans.kind === "single-choice" && task.kind === "single-choice") {
            text =
              task.options.find((o) => o.id === ans.optionId)?.label || ans.optionId;
          } else if (ans.kind === "short-text" && ans.text.trim()) {
            text = ans.text;
          }
        }

        return (
          <div key={task.id} className="card">
            <p>
              <strong>
                {index + 1}. {task.prompt}
              </strong>
            </p>
            <p>
              Ответ: {text}
              {isPending && (
                <span style={{ color: "#d97706", marginLeft: "8px" }}>
                  (не сохранено на сервере)
                </span>
              )}
            </p>
            {ans && (
              <button
                type="button"
                onClick={() => onDelete(task.id)}
                style={{ background: "#dc3545", fontSize: "12px" }}
              >
                Удалить
              </button>
            )}
          </div>
        );
      })}

      <div style={{ marginTop: "20px", display: "flex", gap: "10px" }}>
        <button type="button" className="btn-secondary" onClick={onBack}>
          Вернуться
        </button>
        <button
          type="button"
          onClick={onFinish}
          disabled={state.loading}
          style={{ marginLeft: "auto", background: "green" }}
        >
          Завершить попытку
        </button>
      </div>
    </div>
  );
}