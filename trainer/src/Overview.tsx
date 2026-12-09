import type { TrainingSet } from "./domain";
import type { ApiResult } from "./api";

type OverviewProps = {
  set: TrainingSet;
  result: ApiResult;
  onRestart: () => void;
};

export function Overview({ set, result, onRestart }: OverviewProps) {
  return (
    <div>
      <h2>Попытка завершена</h2>
      <p>
        Статус: <strong>{result.status}</strong>
      </p>
      <p>
        Результат:{" "}
        {result.score !== null ? (
          `${result.score} из ${result.maxScore}`
        ) : (
          <em>Ожидание проверки</em>
        )}
      </p>
      <h3>Ваши ответы:</h3>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {result.items.map((item) => {
          const task = set.tasks.find((t) => t.id === item.taskId);
          return (
            <li
              key={item.taskId}
              style={{
                padding: 12,
                marginBottom: 8,
                border: "1px solid #ddd",
                borderRadius: 4,
              }}
            >
              <strong>{task?.id || item.taskId}</strong> ({task?.topic})
              <div style={{ marginLeft: 16, marginTop: 4, color: "#555" }}>
                Статус: {item.status}
                {item.score !== null && ` (${item.score}/${item.maxScore})`}
                {item.feedback && ` — ${item.feedback}`}
              </div>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={onRestart}
        style={{ marginTop: 16, padding: "12px 24px", fontSize: "1em", cursor: "pointer" }}
      >
        Начать новую попытку
      </button>
    </div>
  );
}