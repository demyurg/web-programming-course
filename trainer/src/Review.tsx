import type { TrainingSet } from "./domain";
import type { ApiResult } from "./api";

type ReviewProps = {
  set: TrainingSet;
  result: ApiResult;
};

export function Review({ set, result }: ReviewProps) {
  return (
    <div>
      <h2>Попытка завершена</h2>
      <p>Статус: <strong>{result.status}</strong></p>
      <p>
        Результат:{" "}
        {result.score !== null ? `${result.score} из ${result.maxScore}` : "Ожидание проверки"}
      </p>
      <h3>Ответы:</h3>
      <ul>
        {result.items.map((item) => {
          const task = set.tasks.find((t) => t.id === item.taskId);
          return (
            <li key={item.taskId}>
              <strong>{task?.id || item.taskId}</strong>: {item.status}
              {item.score !== null && ` (${item.score}/${item.maxScore})`}
              {item.feedback && ` — ${item.feedback}`}
            </li>
          );
        })}
      </ul>
    </div>
  );
}